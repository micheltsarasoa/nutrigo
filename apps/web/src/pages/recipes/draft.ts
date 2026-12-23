import {
  type Difficulty,
  type Ingredient,
  type MealType,
  nutritionPerServing,
  type RecipeInput,
  toGrams,
  type Unit,
} from "@nutrigo/shared";
import { DISH_CHOICES } from "./dishes.ts";

/** What the editor's fields hold: numbers stay text until the recipe is saved. */
export type Draft = {
  name: string;
  description: string;
  mealTypes: MealType[];
  isVeggie: boolean;
  servings: string;
  prepMin: string;
  cookMin: string;
  difficulty: Difficulty | null;
  drawing: string | null;
  lines: Line[];
  steps: Step[];
  tools: string[];
  notes: string;
};
export type Line = {
  key: number;
  /** Null until an ingredient is picked. */
  ingredientId: number | null;
  /** What is typed in the field. */
  text: string;
  quantity: string;
  unit: Unit;
};
export type Step = { key: number; title: string; body: string };

/** Lines and steps move: each keeps its key. */
let nextKey = 0;
export const newLine = (): Line => ({
  key: nextKey++,
  ingredientId: null,
  text: "",
  quantity: "",
  unit: "g",
});
export const newStep = (): Step => ({ key: nextKey++, title: "", body: "" });

export const blankDraft = (meal: MealType, name = ""): Draft => ({
  name,
  description: "",
  mealTypes: [meal],
  isVeggie: false,
  servings: "2",
  prepMin: "10",
  cookMin: "20",
  difficulty: "easy",
  drawing: `bowl ${DISH_CHOICES.bowl.colours}`,
  lines: [newLine()],
  steps: [newStep()],
  tools: [],
  notes: "",
});

type Opened = Omit<RecipeInput, "ingredients"> & {
  ingredients: (RecipeInput["ingredients"][number] & { name: string })[];
};
export const draftOf = (recipe: Opened): Draft => ({
  name: recipe.name,
  description: recipe.description ?? "",
  mealTypes: recipe.mealTypes,
  isVeggie: recipe.isVeggie ?? false,
  servings: String(recipe.servings),
  prepMin: String(recipe.prepMin ?? ""),
  cookMin: String(recipe.cookMin ?? ""),
  difficulty: recipe.difficulty ?? null,
  drawing: recipe.drawing ?? null,
  lines: recipe.ingredients.map(({ ingredientId, name, quantity, unit }) => ({
    ...newLine(),
    ingredientId,
    text: name,
    quantity: String(quantity).replace(".", ","),
    unit,
  })),
  steps: recipe.steps.map((step) => ({ ...newStep(), ...step })),
  tools: recipe.tools.map(({ name }) => name),
  notes: recipe.notes ?? "",
});

/** "82,5" → 82.5. NaN when it is not a number. */
export const numberOf = (text: string) =>
  text.trim() ? Number(text.replace(",", ".").replace(/\s/g, "")) : NaN;
export const servingsOf = ({ servings }: Pick<Draft, "servings">) => {
  const n = numberOf(servings);
  return Number.isInteger(n) && n >= 1 ? n : 1;
};

const isFilled = ({ text, quantity }: Line) =>
  Boolean(text.trim() || quantity.trim());

/** What to fix, by field. The keys of the lines and steps are in the names: "food-3". */
export function problemsOf(draft: Draft) {
  const problems: Record<string, string> = {};
  if (!draft.name.trim()) problems.name = "Give the recipe a name.";
  if (!draft.mealTypes.length)
    problems.mealTypes = "Pick at least one meal type.";
  const servings = numberOf(draft.servings);
  if (!(Number.isInteger(servings) && servings >= 1 && servings <= 50))
    problems.servings = "A whole number from 1 to 50.";
  for (const key of ["prepMin", "cookMin"] as const)
    if (draft[key].trim() && !(minutesOf(draft[key])! <= 1440))
      problems[key] = "Minutes, from 0 to 1 440.";

  const lines = draft.lines.filter(isFilled);
  if (!lines.length)
    problems.lines = "Add at least one ingredient: nutrition comes from them.";
  const seen = new Set<number>();
  for (const { key, ingredientId, text, quantity } of lines) {
    if (ingredientId === null)
      problems[`food-${key}`] = text.trim()
        ? `“${text.trim()}” is not in your ingredients. Pick one from the list.`
        : "Pick an ingredient.";
    else if (seen.has(ingredientId))
      problems[`food-${key}`] = `${text} is already in this recipe.`;
    else seen.add(ingredientId);
    if (!(numberOf(quantity) > 0))
      problems[`quantity-${key}`] = "The quantity must be more than 0.";
    else if (numberOf(quantity) > 5000)
      problems[`quantity-${key}`] = "Up to 5 000 per ingredient.";
  }
  for (const { key, title, body } of draft.steps)
    if (!title.trim() && body.trim())
      problems[`step-${key}`] = "Give this step a short title.";
  return problems;
}

/** Null when it is empty, NaN when it is not whole minutes. */
const minutesOf = (text: string) =>
  !text.trim() ? null : /^\d+$/.test(text.trim()) ? Number(text) : NaN;

/** The recipe to save, once there is no problem left. */
export const inputOf = (
  draft: Draft,
  rating: number | null | undefined,
): RecipeInput => ({
  name: draft.name.trim(),
  description: draft.description.trim() || null,
  mealTypes: draft.mealTypes,
  isVeggie: draft.isVeggie,
  drawing: draft.drawing,
  servings: numberOf(draft.servings),
  difficulty: draft.difficulty,
  prepMin: minutesOf(draft.prepMin),
  cookMin: minutesOf(draft.cookMin),
  rating,
  notes: draft.notes.trim() || null,
  ingredients: draft.lines
    .filter(isFilled)
    .map(({ ingredientId, quantity, unit }) => ({
      ingredientId: ingredientId!,
      quantity: numberOf(quantity),
      unit,
    })),
  steps: draft.steps
    .filter(({ title }) => title.trim())
    .map(({ title, body }) => ({ title: title.trim(), body: body.trim() })),
  tools: draft.tools.map((name) => ({ name })),
});

/** The ingredients that are ready, the richest first, and what a serving brings. */
export function nutritionOf(draft: Draft, foods: Ingredient[]) {
  const parts = draft.lines.flatMap(({ key, ingredientId, quantity, unit }) => {
    const food = foods.find(({ id }) => id === ingredientId);
    const amount = numberOf(quantity);
    if (!food || !(amount > 0)) return [];
    const grams = toGrams(amount, unit, food);
    const kcal = (food.kcal100g * grams) / 100;
    return [{ key, food, quantity: amount, unit, grams, kcal }];
  });
  return {
    parts: parts.toSorted((a, b) => b.kcal - a.kcal),
    perServing: nutritionPerServing({
      servings: servingsOf(draft),
      ingredients: parts.map((part) => ({ ...part, ingredient: part.food })),
    }),
  };
}

/** For the servings of the recipe: one piece each, or its usual portion. */
export function usualQuantity(food: Ingredient, servings: string) {
  const { defaultUnit, gramsPerUnit, portionG } = food;
  const each =
    defaultUnit === "piece"
      ? 1
      : (portionG ?? 100) / (defaultUnit === "ml" ? (gramsPerUnit ?? 1) : 1);
  return String(Math.round(each * servingsOf({ servings })));
}

/** A picked food can be counted in its own unit, or in grams. */
export const unitsOf = (food: Ingredient | undefined, unit: Unit): Unit[] => [
  ...new Set([food?.defaultUnit ?? "g", unit, "g" as const]),
];

/** The first meal type gives the colour, so the new one goes last. */
export const toggled = (types: MealType[], meal: MealType) =>
  types.includes(meal) ? types.filter((m) => m !== meal) : [...types, meal];

export function moved<T>(list: T[], from: number, to: number) {
  const next = list.toSpliced(from, 1);
  next.splice(to, 0, list[from]!);
  return next;
}
