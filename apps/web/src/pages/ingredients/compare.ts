import { type PantryFood, portionOf } from "./pantry.ts";
import { splitOf } from "./triangle.ts";

export const BASES = {
  "100g": {
    name: "Per 100 g",
    sub: "Per 100 g",
    short: "per 100 g",
  },
  "100kcal": {
    name: "Per 100 kcal",
    sub: "Per 100 kcal: what each brings for the same energy",
    short: "per 100 kcal",
  },
  portion: {
    name: "Per portion",
    sub: "Per usual portion",
    short: "per portion",
  },
} as const;
export type Basis = keyof typeof BASES;

type Row = {
  key: string;
  label: string;
  /** Instead of the basis: this one doesn't depend on it. */
  sub?: string;
  unit: "kcal" | "g" | "mg" | "€" | "%" | "";
  colour: "kcal" | "carbs" | "protein" | "fat";
  value: (food: PantryFood) => number | null | undefined;
  isFixed?: boolean;
  /** Which end is the best one, and how to say it. */
  best?: "min" | "max";
  win?: string;
};

const NUTRITION: Row[] = [
  {
    key: "kcal",
    label: "Energy",
    unit: "kcal",
    colour: "kcal",
    value: (food) => food.kcal100g,
    best: "min",
    win: "Lightest",
  },
  {
    key: "carbs",
    label: "Carbs",
    unit: "g",
    colour: "carbs",
    value: (food) => food.carbs100g,
  },
  {
    key: "sugars",
    label: "of which sugars",
    unit: "g",
    colour: "carbs",
    value: (food) => food.sugars100g,
    best: "min",
    win: "Least sugar",
  },
  {
    key: "fibre",
    label: "Fibre",
    unit: "g",
    colour: "kcal",
    value: (food) => food.fibre100g,
    best: "max",
    win: "Most fibre",
  },
  {
    key: "protein",
    label: "Protein",
    unit: "g",
    colour: "protein",
    value: (food) => food.protein100g,
    best: "max",
    win: "Most protein",
  },
  {
    key: "fat",
    label: "Fat",
    unit: "g",
    colour: "fat",
    value: (food) => food.fat100g,
    best: "min",
    win: "Leanest",
  },
  {
    key: "sodium",
    label: "Sodium",
    unit: "mg",
    colour: "fat",
    value: (food) => food.sodiumMg100g,
    best: "min",
    win: "Least salt",
  },
];
const QUALITY: Row[] = [
  {
    key: "share",
    label: "Protein share",
    sub: "of the kcal",
    unit: "%",
    colour: "protein",
    value: (food) => (food.macroKcal ? splitOf(food).protein * 100 : null),
    isFixed: true,
    best: "max",
    win: "Best ratio",
  },
  {
    key: "price",
    label: "Price",
    sub: "for this amount",
    unit: "€",
    colour: "kcal",
    value: (food) => food.costPer100g,
    best: "min",
    win: "Cheapest",
  },
  {
    key: "proteinCost",
    label: "Protein cost",
    sub: "€ per 10 g protein",
    unit: "€",
    colour: "protein",
    value: (food) => food.proteinCost,
    isFixed: true,
    best: "min",
    win: "Best value",
  },
  {
    key: "used",
    label: "Used in",
    sub: "recipes",
    unit: "",
    colour: "kcal",
    value: (food) => food.recipes.length,
    isFixed: true,
  },
];

export type ComparedRow = Omit<Row, "best"> & {
  isQuality: boolean;
  /** One per food. Null when it isn't known. */
  values: (number | null)[];
  /** The place of the best one, when they differ. */
  best: number | null;
};

function factor(food: PantryFood, basis: Basis) {
  if (basis === "100kcal") return food.kcal100g ? 100 / food.kcal100g : null;
  return basis === "portion" ? portionOf(food) / 100 : 1;
}

/** Every row of the comparison of 2 to 4 foods. */
export function compareFoods(foods: PantryFood[], basis: Basis): ComparedRow[] {
  return [...NUTRITION, ...QUALITY].map((row) => {
    const values = foods.map((food) => {
      const value = row.value(food) ?? null;
      const by = row.isFixed ? 1 : factor(food, basis);
      return value === null || by === null ? null : value * by;
    });
    const known = values.filter((value) => value !== null);
    const [min, max] = [Math.min(...known), Math.max(...known)];
    const hasBest = row.best && known.length > 1 && max - min > 1e-6;
    return {
      ...row,
      isQuality: QUALITY.includes(row),
      values,
      best: hasBest ? values.indexOf(row.best === "min" ? min : max) : null,
    };
  });
}
