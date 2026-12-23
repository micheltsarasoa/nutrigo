import { z } from "zod";
import { IsoDate } from "./plan.ts";
import { MealType } from "./recipes.ts";
import { ItemMeal } from "./shopping-schema.ts";
import { packsFor, type PricedIngredient } from "./shopping.ts";

// What is at home, and what the planned meals need of it. Weights are in grams.

export const Place = z.enum(["fridge", "freezer", "pantry"]);
export type Place = z.infer<typeof Place>;

/** All there is of a food in one place, with one date. */
export const StockItem = z.object({
  ingredientId: z.number().int(),
  place: Place,
  grams: z.number().positive(),
  useBy: IsoDate.nullable(),
});
export type StockItem = z.infer<typeof StockItem>;

export const FridgeMeal = z.object({
  id: z.number().int(),
  date: z.string(),
  slot: MealType,
  servings: z.number(),
  isEaten: z.boolean(),
  recipe: ItemMeal.shape.recipe,
  foods: z.array(
    z.object({ ingredientId: z.number().int(), grams: z.number() }),
  ),
});
export type FridgeMeal = z.infer<typeof FridgeMeal>;

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
/** What is lacking. Floats leave crumbs behind: they don't count. */
const lack = (need: number, have: number) =>
  need - have > 1e-7 ? need - have : 0;

export const inStock = (stock: StockItem[], ingredientId: number) =>
  sum(
    stock
      .filter((item) => item.ingredientId === ingredientId)
      .map(({ grams }) => grams),
  );

/** Adds to a place. When it already has some, the earlier of the two dates stays. */
export function addStock(stock: StockItem[], added: StockItem): StockItem[] {
  const isSame = (item: StockItem) =>
    item.ingredientId === added.ingredientId && item.place === added.place;
  const there = stock.find(isSame);
  if (!there) return [...stock, added];
  const dates = [there.useBy, added.useBy].filter((date) => date !== null);
  const merged = {
    ...added,
    grams: there.grams + added.grams,
    useBy: dates.sort()[0] ?? null,
  };
  return stock.map((item) => (isSame(item) ? merged : item));
}

export type FoodNeed = {
  ingredientId: number;
  /** For the meals still to eat. */
  needed: number;
  /** For the meals already eaten: it has left the stock. */
  eaten: number;
  inStock: number;
  toBuy: number;
  /** Whole packs to buy, and their price. Null without a price. */
  packs: number | null;
  cents: number | null;
};

/** Shares the stock between the meals, in their order: the first ones are served first. */
export function coverage(
  planned: FridgeMeal[],
  stock: StockItem[],
  foods: (PricedIngredient & { id: number })[],
) {
  const totals = new Map<number, { needed: number; eaten: number }>();
  const meals = planned.map((meal) => {
    const lines = meal.foods.map(({ ingredientId, grams }) => {
      const total = totals.get(ingredientId) ?? { needed: 0, eaten: 0 };
      totals.set(ingredientId, total);
      const left = Math.max(0, inStock(stock, ingredientId) - total.needed);
      total[meal.isEaten ? "eaten" : "needed"] += grams;
      return {
        ingredientId,
        grams,
        short: meal.isEaten ? 0 : lack(grams, left),
      };
    });
    const missing = lines.filter(({ short }) => short).length;
    return { ...meal, foods: lines, missing };
  });

  const cost = { left: 0, saved: 0, whole: 0 };
  const needs = [...totals].map(
    ([ingredientId, { needed, eaten }]): FoodNeed => {
      const food = foods.find(({ id }) => id === ingredientId);
      const buy = (grams: number) => {
        if (!grams) return { packs: 0, cents: 0 };
        const packs = food ? packsFor(grams, "g", food)?.count : undefined;
        return packs === undefined
          ? { packs: null, cents: null }
          : { packs, cents: packs * food!.priceCents! };
      };
      const have = inStock(stock, ingredientId);
      const toBuy = lack(needed, have);
      const { packs, cents } = buy(toBuy);
      cost.left += cents ?? 0;
      cost.saved += (buy(needed).cents ?? 0) - (cents ?? 0);
      cost.whole += buy(needed + eaten).cents ?? 0;
      return {
        ingredientId,
        needed,
        eaten,
        inStock: have,
        toBuy,
        packs,
        cents,
      };
    },
  );
  return { meals, needs, cost };
}
export type Coverage = ReturnType<typeof coverage>;
