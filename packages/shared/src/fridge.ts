import { z } from "zod";
import { IsoDate } from "./plan.ts";
import { type Category, Ingredient, MealType } from "./recipes.ts";
import { ItemMeal, StockRule } from "./shopping-schema.ts";
import { packsFor, type PricedIngredient } from "./shopping.ts";

// What is at home, and what the planned meals need of it. Weights are in grams.

/** 100 tonnes: a typing mistake. */
export const MAX_GRAMS = 1e8;

export const Place = z.enum(["fridge", "freezer", "pantry"]);
export type Place = z.infer<typeof Place>;

/** All there is of a food in one place, with one date. */
export const StockItem = z.object({
  ingredientId: z.number().int(),
  place: Place,
  grams: z.number().positive().max(MAX_GRAMS),
  useBy: IsoDate.nullable(),
});
export type StockItem = z.infer<typeof StockItem>;

/** PUT /api/fridge/stock: all there is now of some foods. Nothing in `stock`: they are finished. */
export const StockChange = z
  .object({
    ingredientIds: z.array(z.number().int().positive()).min(1).max(500),
    stock: z.array(StockItem).max(1500),
  })
  .refine(({ ingredientIds, stock }) =>
    stock.every(({ ingredientId }) => ingredientIds.includes(ingredientId)),
  )
  .refine(
    ({ stock }) =>
      new Set(stock.map((item) => `${item.ingredientId} ${item.place}`))
        .size === stock.length,
  );
export type StockChange = z.infer<typeof StockChange>;

/** PUT /shopping-lists/:week/shop: bought items leave the list for the Fridge, or come back. */
export const ShopInput = z.object({
  itemIds: z.array(z.number().int().positive()).min(1).max(1000),
  isPutAway: z.boolean(),
  /** The stock of the foods bought, once done. Null: nothing goes in the Fridge. */
  change: StockChange.nullable(),
  inFull: StockRule.shape.inFull,
});
export type ShopInput = z.infer<typeof ShopInput>;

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

/** `archivedAt`: hidden, but still at home or planned (ADR-0020). It is not offered any more. */
const FridgeFood = Ingredient.extend({ archivedAt: z.string().nullable() });
export type FridgeFood = z.infer<typeof FridgeFood>;

/** GET /api/fridge/:isoWeek */
export const FridgeWeek = z.object({
  foods: z.array(FridgeFood),
  stock: z.array(StockItem),
  /** In the order they are eaten. */
  meals: z.array(FridgeMeal),
});
export type FridgeWeek = z.infer<typeof FridgeWeek>;

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
/** What is lacking. Floats leave crumbs behind: they don't count. */
export const lack = (need: number, have: number) =>
  need - have > 1e-7 ? need - have : 0;

export const inStock = (stock: StockItem[], ingredientId: number) =>
  sum(
    stock
      .filter((item) => item.ingredientId === ingredientId)
      .map(({ grams }) => grams),
  );

/** Where a food usually goes. The owner can change it. */
export const usualPlace = (category: Category): Place =>
  category === "grains" || category === "others" ? "pantry" : "fridge";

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

/** Without a date, the freezer comes last. */
const TAKE_FROM: Place[] = ["fridge", "pantry", "freezer"];

/** Takes the food of a meal out, the soonest date first. `taken` can be less than asked. */
export function takeStock(
  stock: StockItem[],
  foods: FridgeMeal["foods"],
): { stock: StockItem[]; taken: StockItem[] } {
  const taken: StockItem[] = [];
  let left = stock;
  for (const { ingredientId, grams } of foods) {
    let asked = grams;
    const items = left
      .filter((item) => item.ingredientId === ingredientId)
      .sort(
        (a, b) =>
          (a.useBy ?? "9").localeCompare(b.useBy ?? "9") ||
          TAKE_FROM.indexOf(a.place) - TAKE_FROM.indexOf(b.place),
      );
    for (const item of items) {
      if (!asked) break;
      const rest = lack(item.grams, asked);
      taken.push({ ...item, grams: item.grams - rest });
      asked = lack(asked, item.grams);
      left = left.flatMap((other) =>
        other !== item ? other : rest ? { ...item, grams: rest } : [],
      );
    }
  }
  return { stock: left, taken };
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
