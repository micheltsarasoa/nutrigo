import {
  Category,
  type Ingredient,
  type RecipeSummary,
  toGrams,
} from "@nutrigo/shared";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { fold } from "../../shell/fold.ts";
import { categoryInfo } from "../shared/categories.ts";
import { energySplit } from "../shared/day.ts";

/** An ingredient, and what its values tell. */
export type PantryFood = Ingredient & {
  /** The recipes that use it. */
  recipes: RecipeSummary[];
  /** In cents. Null without a price. */
  costPer100g: number | null;
  /** In cents for 10 g of protein. Null without a price, or under 5 g of protein. */
  proteinCost: number | null;
  /** The kcal its macros give. */
  macroKcal: number;
  /** How far its kcal are from that: 0.2 is 20% above. */
  gap: number;
  /** The kcal and the macros disagree. */
  isOff: boolean;
};

export const macrosOf = (food: Ingredient) => ({
  kcal: food.kcal100g,
  carbs: food.carbs100g,
  protein: food.protein100g,
  fat: food.fat100g,
});

function costPer100g(food: Ingredient) {
  const { priceCents, pricePackQty, pricePackUnit, gramsPerUnit } = food;
  if (priceCents == null || !pricePackQty || !pricePackUnit) return null;
  if (pricePackUnit === "piece" && !gramsPerUnit) return null;
  return (priceCents / toGrams(pricePackQty, pricePackUnit, food)) * 100;
}

export function pantryOf(foods: Ingredient[], recipes: RecipeSummary[]) {
  return foods.map((food): PantryFood => {
    const { kcal100g: kcal, carbs100g, protein100g, fat100g } = food;
    const macroKcal = carbs100g * 4 + protein100g * 4 + fat100g * 9;
    const gap = macroKcal ? (kcal - macroKcal) / macroKcal : kcal ? 1 : 0;
    const cost = costPer100g(food);
    return {
      ...food,
      recipes: recipes.filter((recipe) =>
        recipe.foods?.some(({ name }) => name === food.name),
      ),
      costPer100g: cost,
      proteinCost:
        cost !== null && protein100g >= 5 ? (cost / protein100g) * 10 : null,
      macroKcal,
      gap,
      // Under 5 kcal it is only rounding.
      isOff: Math.abs(gap) > 0.15 && Math.abs(kcal - macroKcal) > 5,
    };
  });
}

/** The weight of a usual portion, or of one piece. */
export const portionOf = ({
  defaultUnit,
  gramsPerUnit,
  portionG,
}: Ingredient) =>
  (defaultUnit === "piece" ? gramsPerUnit : null) ?? portionG ?? 100;

/** The `count` foods that could replace this one: close macros and kcal, better in its category. */
export function closest(
  food: PantryFood,
  foods: PantryFood[],
  count: number,
  except: number[] = [],
) {
  const own = energySplit(macrosOf(food));
  const distance = (other: PantryFood) => {
    const split = energySplit(macrosOf(other));
    return (
      Math.abs(own.carbs - split.carbs) +
      Math.abs(own.protein - split.protein) +
      Math.abs(own.fat - split.fat) +
      Math.abs(food.kcal100g - other.kcal100g) / 300 +
      (food.category === other.category ? 0 : 0.35)
    );
  };
  return foods
    .filter(({ id }) => id !== food.id && !except.includes(id))
    .toSorted((a, b) => distance(a) - distance(b))
    .slice(0, count);
}

export const SOURCES: Record<
  Ingredient["source"],
  { name: string; short: string; icon: IconName }
> = {
  manual: { name: "Added by hand", short: "", icon: "edit" },
  ciqual: { name: "CIQUAL", short: "CIQUAL", icon: "database" },
  off: { name: "Open Food Facts", short: "OFF", icon: "barcode" },
  ai_estimate: { name: "AI estimate", short: "AI", icon: "spark" },
};

type Tag = {
  name: string;
  /** In the line above the table: "8 of 62 ingredients · unused". */
  word: string;
  icon: IconName;
  has: (food: PantryFood) => boolean;
};

/** The quick filters. */
export const TAGS = {
  imported: {
    name: "Imported",
    word: "imported",
    icon: "database",
    has: ({ source }) => source !== "manual",
  },
  unused: {
    name: "Unused",
    word: "unused",
    icon: "blank",
    has: ({ recipes }) => !recipes.length,
  },
  protein: {
    name: "Protein ≥ 20 g",
    word: "protein 20 g or more",
    icon: "food-protein",
    has: ({ protein100g }) => protein100g >= 20,
  },
  check: {
    name: "kcal check",
    word: "kcal to check",
    icon: "alert",
    has: ({ isOff }) => isOff,
  },
} satisfies Record<string, Tag>;
export type TagKey = keyof typeof TAGS;

export type Filters = {
  query: string;
  category: Category | null;
  tags: ReadonlySet<TagKey>;
};
export const NO_FILTER: Filters = {
  query: "",
  category: null,
  tags: new Set(),
};

export const isFiltered = ({ query, category, tags }: Filters) =>
  Boolean(query.trim() || category || tags.size);

/** "dairy, unused" */
export const filterWords = ({ category, tags }: Filters) =>
  [
    ...(category ? [categoryInfo(category).name.toLowerCase()] : []),
    ...[...tags].map((tag) => TAGS[tag].word),
  ].join(", ");

export const wordsOf = (query: string) =>
  fold(query).split(/\s+/).filter(Boolean);

/** Every word is in its name or its other names. */
export function filterFoods(
  foods: PantryFood[],
  { query, category, tags }: Filters,
) {
  const words = wordsOf(query);
  return foods.filter((food) => {
    const text = fold(`${food.name} ${food.secondName ?? ""}`);
    return (
      (!category || food.category === category) &&
      [...tags].every((tag) => TAGS[tag].has(food)) &&
      words.every((word) => text.includes(word))
    );
  });
}

/** The numbers that can be changed in the table. */
export const FIELDS = {
  kcal: "kcal100g",
  carbs: "carbs100g",
  protein: "protein100g",
  fat: "fat100g",
  fibre: "fibre100g",
  sugars: "sugars100g",
  sodium: "sodiumMg100g",
} as const;
export type FieldKey = keyof typeof FIELDS;
export const isField = (key: string): key is FieldKey => key in FIELDS;

type Column = {
  name: string;
  /** Under the name, in small. */
  unit: string;
  /** To sort by it. Null goes last. */
  value: (food: PantryFood) => number | string | null | undefined;
  /** The first click sorts from the highest. */
  highFirst?: boolean;
  /** Can be hidden. */
  isOptional?: boolean;
};

/** The columns of the table, in order. */
export const COLUMNS = {
  name: { name: "Ingredient", unit: "per 100 g", value: (f) => fold(f.name) },
  category: {
    name: "Category",
    unit: "",
    value: (f) => Category.options.indexOf(f.category),
    isOptional: true,
  },
  kcal: {
    name: "Energy",
    unit: "kcal",
    value: (f) => f.kcal100g,
    highFirst: true,
  },
  carbs: {
    name: "Carbs",
    unit: "g",
    value: (f) => f.carbs100g,
    highFirst: true,
  },
  protein: {
    name: "Protein",
    unit: "g",
    value: (f) => f.protein100g,
    highFirst: true,
  },
  fat: { name: "Fat", unit: "g", value: (f) => f.fat100g, highFirst: true },
  fibre: {
    name: "Fibre",
    unit: "g",
    value: (f) => f.fibre100g,
    highFirst: true,
    isOptional: true,
  },
  sugars: {
    name: "Sugars",
    unit: "g",
    value: (f) => f.sugars100g,
    highFirst: true,
    isOptional: true,
  },
  sodium: {
    name: "Sodium",
    unit: "mg",
    value: (f) => f.sodiumMg100g,
    highFirst: true,
    isOptional: true,
  },
  price: {
    name: "Price",
    unit: "€ / 100 g",
    value: (f) => f.costPer100g,
    isOptional: true,
  },
  proteinCost: {
    name: "Protein cost",
    unit: "€ / 10 g protein",
    value: (f) => f.proteinCost,
    isOptional: true,
  },
  used: {
    name: "Used in",
    unit: "recipes",
    value: (f) => f.recipes.length,
    highFirst: true,
    isOptional: true,
  },
} satisfies Record<string, Column>;
export type ColumnKey = keyof typeof COLUMNS;
export const COLUMN_KEYS = Object.keys(COLUMNS) as ColumnKey[];
export const columnOf = (key: ColumnKey): Column => COLUMNS[key];

export type Sort = { key: ColumnKey; isDown: boolean };
export const BY_NAME: Sort = { key: "name", isDown: false };

/** In the Sort menu. */
export const SORTS: Sort[] = [
  BY_NAME,
  { key: "kcal", isDown: true },
  { key: "protein", isDown: true },
  { key: "proteinCost", isDown: false },
  { key: "used", isDown: true },
  { key: "kcal", isDown: false },
  { key: "fat", isDown: true },
  { key: "fibre", isDown: true },
];

export function sortName({ key, isDown }: Sort) {
  if (key === "name") return isDown ? "Name Z–A" : "Name A–Z";
  if (key === "category") return "Category";
  const name = key === "kcal" ? "Calories" : COLUMNS[key].name;
  const [down, up] =
    key === "price" || key === "proteinCost"
      ? ["priciest", "cheapest"]
      : key === "used"
        ? ["most", "least"]
        : ["highest", "lowest"];
  return `${name}, ${isDown ? down : up} first`;
}

/** A click on a title: sorts by it, then the other way round. */
export const nextSort = (sort: Sort, key: ColumnKey): Sort => ({
  key,
  isDown: sort.key === key ? !sort.isDown : !!columnOf(key).highFirst,
});

export function sortFoods(foods: PantryFood[], { key, isDown }: Sort) {
  const { value } = columnOf(key);
  return foods.toSorted((a, b) => {
    const [x, y] = [value(a), value(b)];
    const byName = a.name.localeCompare(b.name, "fr");
    if (x == null || y == null)
      return Number(x == null) - Number(y == null) || byName;
    const order =
      typeof x === "string" ? x.localeCompare(String(y), "fr") : x - Number(y);
    return (isDown ? -order : order) || byName;
  });
}

/** The foods with a protein cost, the cheapest first. */
export const cheapest = (foods: PantryFood[]) =>
  sortFoods(
    foods.filter((food) => food.proteinCost !== null),
    { key: "proteinCost", isDown: false },
  );

/** The cheapest proteins, from the foods whose kcal come from protein for a fifth or more. */
export const cheapProteins = (foods: PantryFood[]) =>
  cheapest(
    foods.filter((food) => food.protein100g * 4 >= food.macroKcal * 0.2),
  );

export function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[middle]!
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Colours a protein cost: cheap, fairly cheap or pricey, against the others. */
export function heatOf(foods: PantryFood[]) {
  const costs = foods
    .flatMap(({ proteinCost }) => proteinCost ?? [])
    .sort((a, b) => a - b);
  const at = (share: number) =>
    costs[Math.min(costs.length - 1, Math.floor(share * costs.length))]!;
  return (cost: number) =>
    cost <= at(0.2)
      ? "cheap"
      : cost <= at(0.45)
        ? "fair"
        : cost >= at(0.8)
          ? "pricey"
          : null;
}
