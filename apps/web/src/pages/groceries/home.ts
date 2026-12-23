import {
  coverage,
  type FridgeFood,
  type FridgeWeek,
  type Ingredient,
  packsFor,
  type Place,
  type ShoppingItem,
  type StockRule,
  usualPlace,
} from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";
import { packGrams, unitGrams, unitOf } from "../fridge/fridge.ts";

/** A planned food, with some at home. In grams. */
export type HomeFood = {
  food: FridgeFood;
  needed: number;
  inStock: number;
  /** The list ignores what is at home. */
  isInFull: boolean;
};

/** What is at home, for the list of a week. */
export function homeOf(
  { foods, stock, meals }: FridgeWeek,
  { subtracts, inFull }: StockRule,
) {
  const planned = coverage(meals, stock, foods).needs.flatMap((need) => {
    const food = foods.find(({ id }) => id === need.ingredientId);
    if (!food || !need.needed) return [];
    const isInFull = !subtracts || inFull.includes(food.id);
    return { ...need, food, isInFull };
  });
  const subtracted = planned.filter(({ isInFull }) => !isInFull);
  const covered = subtracted.filter(({ toBuy }) => !toBuy).length;
  return {
    /** The planned foods, at home or not. */
    planned: planned.length,
    foods: planned.filter(({ inStock }) => inStock) satisfies HomeFood[],
    toBuy: planned.length - covered,
    /** The planned foods the list leaves out: there is enough. */
    covered,
    savedCents: subtracted.reduce((sum, { food, needed, cents }) => {
      const packs = packsFor(needed, "g", food)?.count ?? 0;
      return sum + packs * (food.priceCents ?? 0) - (cents ?? 0);
    }, 0),
  };
}
export type Home = ReturnType<typeof homeOf>;

export type PutAwayLine = { food: FridgeFood; grams: number; place: Place };

/** What the bought items add to the Fridge. Those that are not food, or can't be weighed, are left out. */
export const linesFor = (
  bought: ShoppingItem[],
  { foods, stock }: FridgeWeek,
): PutAwayLine[] =>
  bought.flatMap((item) => {
    const isPlanned = item.ingredientId !== null;
    const food = foods.find(({ id, name, archivedAt }) =>
      isPlanned
        ? id === item.ingredientId
        : !archivedAt && fold(name) === fold(item.label),
    );
    const grams = food && gramsOf(item, food);
    if (!grams) return [];
    const pack = isPlanned && packsFor(grams, "g", food)?.count;
    return {
      food,
      grams: pack ? pack * packGrams(food)! : grams,
      place:
        stock.find(({ ingredientId }) => ingredientId === food.id)?.place ??
        usualPlace(food.category),
    };
  });

function gramsOf({ quantity, unit }: ShoppingItem, food: Ingredient) {
  if (!quantity || !unit) return null;
  if (unit === "pack") return quantity * (packGrams(food) ?? 0);
  return unit === "g" || unit === unitOf(food)
    ? quantity * unitGrams(food, unit)
    : null;
}
