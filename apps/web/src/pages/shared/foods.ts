import {
  type Ingredient,
  type Macros,
  type MealEntry,
  type MealType,
  type RecipeSummary,
  nutritionPerGram,
} from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";
import { quantityOf } from "./day.ts";

/** Something to log: an ingredient, counted in grams, or a recipe, counted in servings. */
export type Food = {
  key: string;
  name: string;
  /** Null for a recipe. */
  category: Ingredient["category"] | null;
  ref: { ingredientId: number } | { recipeId: number };
  /** Per gram, or per serving. */
  nutrition: Macros;
  /** The quantity last eaten, else 100 g or 1 serving. */
  usual: number;
  /** Where it comes from. */
  tag: string;
  /** Only for a recipe: its meals and its drawing. */
  meals?: MealType[];
  drawing?: string | null;
};

const SOURCES: Record<Ingredient["source"], string> = {
  manual: "MINE",
  off: "OFF",
  ciqual: "CIQUAL",
  ai_estimate: "AI",
};

export const isRecipe = (food: Food) => "recipeId" in food.ref;

const keyOf = (e: Pick<MealEntry, "ingredientId" | "recipeId">) =>
  e.ingredientId ? `food-${e.ingredientId}` : `recipe-${e.recipeId}`;

/** The food of an entry, even if its recipe is archived. */
export const foodOf = (entry: MealEntry): Food => ({
  key: keyOf(entry),
  name: entry.recipeName,
  category: entry.category,
  ref: entry.ingredientId
    ? { ingredientId: entry.ingredientId }
    : { recipeId: entry.recipeId! },
  nutrition: entry.nutrition,
  usual: quantityOf(entry),
  tag: entry.ingredientId ? "" : "RECIPE",
  meals: [entry.slot],
  drawing: entry.drawing,
});

/** All the foods by name, and those eaten lately (`eaten`: the latest entry of each). */
export function foodsOf(
  ingredients: Ingredient[],
  recipes: RecipeSummary[],
  eaten: MealEntry[],
) {
  const last = new Map(eaten.map((e) => [keyOf(e), quantityOf(e)]));
  const foods: Food[] = [
    ...ingredients.map((i) => {
      const { kcal, carbs, protein, fat } = nutritionPerGram(i);
      const key = keyOf({ ingredientId: i.id, recipeId: null });
      return {
        key,
        name: i.name,
        category: i.category,
        ref: { ingredientId: i.id },
        nutrition: { kcal, carbs, protein, fat },
        usual: last.get(key) ?? 100,
        tag: SOURCES[i.source],
      };
    }),
    ...recipes.map((r) => {
      const key = keyOf({ recipeId: r.id });
      return {
        key,
        name: r.name,
        category: null,
        ref: { recipeId: r.id },
        nutrition: {
          kcal: r.kcalPerServing,
          carbs: r.carbsPerServing ?? 0,
          protein: r.proteinPerServing ?? 0,
          fat: r.fatPerServing ?? 0,
        },
        usual: last.get(key) ?? 1,
        tag: "RECIPE",
        meals: r.mealTypes,
        drawing: r.drawing,
      };
    }),
  ].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const byKey = new Map(foods.map((food) => [food.key, food]));
  const recent = eaten
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .flatMap((e) => byKey.get(keyOf(e)) ?? []);
  return { foods, recent };
}

/** The foods whose name has every word of `query`. Names starting with it come first. */
export function searchFoods(foods: Food[], query: string) {
  const words = fold(query).split(/\s+/);
  const rank = (name: string) =>
    name.startsWith(words[0]!) ? 0 : name.includes(` ${words[0]}`) ? 1 : 2;
  return foods
    .map((food) => ({ food, name: fold(food.name) }))
    .filter(({ name }) => words.every((word) => name.includes(word)))
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map(({ food }) => food);
}

const MEAL_WORDS: [RegExp, MealType][] = [
  [/\b(petit[- ]?dej(euner)?|breakfast)\b/, "breakfast"],
  [/\b(lunch|dejeuner)\b/, "lunch"],
  [/\b(snacks?|gouter|collation)\b/, "snack"],
  [/\b(dinner|diner|supper)\b/, "dinner"],
];
const AMOUNT = /(?<!\S)(\d{1,4}(?:[.,]\d+)?)\s*(?:g|serv\.?)?(?!\S)/;

/** Reads "skyr 150 breakfast", in any order, in English or French. */
export function parseQuick(text: string) {
  let term = fold(text);
  let slot: MealType | null = null;
  for (const [words, meal] of MEAL_WORDS)
    if (!slot && words.test(term)) {
      slot = meal;
      term = term.replace(words, " ");
    }
  const amount = AMOUNT.exec(term);
  if (amount) term = term.replace(amount[0], " ");
  return {
    term: term.replace(/\s+/g, " ").trim(),
    amount: amount && Number(amount[1]!.replace(",", ".")),
    slot,
  };
}

/** 1 to 5000 g, or 0.5 to 20 servings by halves (the API's limits). */
export const isValid = (food: Food, amount: number) =>
  isRecipe(food)
    ? amount >= 0.5 && amount <= 20 && amount % 0.5 === 0
    : amount >= 1 && amount <= 5000;

type Format = (n: number) => string;

/** "63 kcal / 100 g" or "480 kcal / serving" */
export const kcalPer = (food: Food, number: Format) =>
  isRecipe(food)
    ? `${number(Math.round(food.nutrition.kcal))} kcal / serving`
    : `${number(Math.round(food.nutrition.kcal * 100))} kcal / 100 g`;

/** "150 g" or "1.5 serv." */
export const amountText = (food: Food, amount: number, number: Format) =>
  isRecipe(food) ? `${amount} serv.` : `${number(amount)} g`;

/** The nutrition of `by` grams or servings. */
export const times = (n: Macros, by: number): Macros => ({
  kcal: n.kcal * by,
  carbs: n.carbs * by,
  protein: n.protein * by,
  fat: n.fat * by,
});
