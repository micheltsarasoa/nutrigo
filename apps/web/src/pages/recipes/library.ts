import type { MealEntry, MealType, RecipeSummary } from "@nutrigo/shared";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { fold } from "../../shell/fold.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { shortDate, weekday } from "../shared/dates.ts";

export type LibraryRecipe = RecipeSummary & {
  /** Its meals this week, in order. */
  uses: MealEntry[];
};

const MEALS: MealType[] = ["breakfast", "lunch", "snack", "dinner"];

/** The meals of a week in the order of the days. */
export const inOrder = (entries: MealEntry[]) =>
  entries.toSorted(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      MEALS.indexOf(a.slot) - MEALS.indexOf(b.slot),
  );

export function libraryOf(recipes: RecipeSummary[], week: MealEntry[]) {
  const meals = inOrder(week);
  return recipes.map((recipe): LibraryRecipe => ({
    ...recipe,
    uses: meals.filter((entry) => entry.recipeId === recipe.id),
  }));
}

export const planned = (uses: MealEntry[]) => uses.filter((e) => !e.eatenAt);
export const eaten = (uses: MealEntry[]) => uses.filter((e) => e.eatenAt);

/** The part of the energy that comes from protein, from 0 to 1. */
export const proteinShare = (recipe: RecipeSummary) =>
  recipe.kcalPerServing
    ? ((recipe.proteinPerServing ?? 0) * 4) / recipe.kcalPerServing
    : 0;

type Tag = {
  name: string;
  /** In the line above the list: "8 of 25 recipes · veggie". */
  word: string;
  has: (recipe: LibraryRecipe) => boolean;
};

/** The quick filters. */
export const TAGS = {
  protein: {
    name: "High protein",
    word: "high protein",
    has: (recipe) => proteinShare(recipe) >= 0.25,
  },
  quick: {
    name: "Under 20 min",
    word: "under 20 min",
    has: ({ totalMin }) => totalMin !== null && totalMin < 20,
  },
  veggie: { name: "Veggie", word: "veggie", has: (r) => r.isVeggie === true },
  favourite: {
    name: "Favourites",
    word: "favourites",
    has: (recipe) => recipe.favourite === true,
  },
  week: {
    name: "This week",
    word: "in this week’s plan",
    has: ({ uses }) => uses.length > 0,
  },
} satisfies Record<string, Tag>;
export type TagKey = keyof typeof TAGS;
export const TAG_ICONS: Record<TagKey, IconName> = {
  protein: "food-protein",
  quick: "bolt",
  veggie: "ingredients",
  favourite: "heart",
  week: "calendar",
};

export type Filters = {
  query: string;
  meal: MealType | null;
  tags: ReadonlySet<TagKey>;
};
export const NO_FILTER: Filters = { query: "", meal: null, tags: new Set() };

export const isFiltered = ({ query, meal, tags }: Filters) =>
  Boolean(query.trim() || meal || tags.size);

/** "dinner + veggie" */
export const filterWords = ({ meal, tags }: Filters) =>
  [
    ...(meal ? [MEAL_NAMES[meal].toLowerCase()] : []),
    ...[...tags].map((tag) => TAGS[tag].word),
  ].join(" + ");

const wordsOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);

const foodText = (food: { name: string; secondName?: string | null }) =>
  fold(`${food.name} ${food.secondName ?? ""}`);

/** The ingredient a searched word finds, when the recipe's name doesn't have this word. */
export function matchedFood(
  { name, foods = [] }: LibraryRecipe,
  query: string,
) {
  const word = wordsOf(query).find((word) => !fold(name).includes(word));
  return word && foods.find((food) => foodText(food).includes(word))?.name;
}

/** Every word is in the name of the recipe or of one of its ingredients. */
const matches = ({ name, foods = [] }: LibraryRecipe, query: string) =>
  wordsOf(query).every((word) =>
    [fold(name), ...foods.map(foodText)].some((text) => text.includes(word)),
  );

export const filterRecipes = (
  recipes: LibraryRecipe[],
  { query, meal, tags }: Filters,
) =>
  recipes.filter(
    (recipe) =>
      (!meal || recipe.mealTypes.includes(meal)) &&
      [...tags].every((tag) => TAGS[tag].has(recipe)) &&
      matches(recipe, query),
  );

type SortRule = {
  /** On the button. */
  short: string;
  /** In the menu. */
  name: string;
  compare: (a: LibraryRecipe, b: LibraryRecipe) => number;
};

/** Each puts the best first. A missing value comes last. */
export const SORTS = {
  name: { short: "Name", name: "Name, A to Z", compare: () => 0 },
  kcal: {
    short: "Calories",
    name: "Calories, lightest first",
    compare: (a, b) => a.kcalPerServing - b.kcalPerServing,
  },
  protein: {
    short: "Protein",
    name: "Protein density, highest first",
    compare: (a, b) => proteinShare(b) - proteinShare(a),
  },
  health: {
    short: "Health",
    name: "Health score, highest first",
    compare: (a, b) => b.healthScore - a.healthScore,
  },
  time: {
    short: "Time",
    name: "Total time, quickest first",
    compare: (a, b) => (a.totalMin ?? 9999) - (b.totalMin ?? 9999),
  },
  rating: {
    short: "Rating",
    name: "Rating, highest first",
    compare: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  },
  cooked: {
    short: "Recently cooked",
    name: "Recently cooked",
    compare: (a, b) => (b.lastCooked ?? "").localeCompare(a.lastCooked ?? ""),
  },
} satisfies Record<string, SortRule>;
export type Sort = keyof typeof SORTS;

export const sortRecipes = (recipes: LibraryRecipe[], sort: Sort) =>
  recipes.toSorted(
    (a, b) => SORTS[sort].compare(a, b) || a.name.localeCompare(b.name, "fr"),
  );

/** "Today dinner", "Sun lunch" */
export const when = (
  { date, slot }: Pick<MealEntry, "date" | "slot">,
  today: string,
) =>
  `${date === today ? "Today" : weekday(date)} ${MEAL_NAMES[slot].toLowerCase()}`;

/** "today", "yesterday", "5 days ago", "3 weeks ago", from two dates. */
export function ago(date: string, today: string) {
  const days = (Date.parse(today) - Date.parse(date)) / 86_400_000;
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return days < 14 ? `${days} days ago` : `${Math.round(days / 7)} weeks ago`;
}

/** "Sun 18 Oct" */
export const cookedOn = (date: string | null | undefined) =>
  date ? shortDate(date) : "–";

export const DIFFICULTY = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** "25 min", "1 h 15" */
export const duration = (minutes: number) =>
  minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60 || ""}`.trim();
