import { describe, expect, it } from "vitest";
import {
  addStock,
  coverage,
  type FridgeMeal,
  inStock,
  type StockItem,
} from "./fridge.ts";

const milk = {
  id: 1,
  priceCents: 105,
  pricePackQty: 1000,
  pricePackUnit: "ml" as const,
  gramsPerUnit: 1.03,
};
const oats = {
  id: 2,
  priceCents: 139,
  pricePackQty: 500,
  pricePackUnit: "g" as const,
};
const honey = { id: 3, priceCents: null };
const foods = [milk, oats, honey];

const stocked = (
  ingredientId: number,
  grams: number,
  over: Partial<StockItem> = {},
): StockItem => ({
  ingredientId,
  place: "fridge",
  grams,
  useBy: null,
  ...over,
});
let id = 1;
const meal = (
  needs: Record<number, number>,
  over: Partial<FridgeMeal> = {},
): FridgeMeal => ({
  id: id++,
  date: "2026-10-23",
  slot: "breakfast",
  servings: 1,
  isEaten: false,
  recipe: null,
  foods: Object.entries(needs).map(([ingredientId, grams]) => ({
    ingredientId: Number(ingredientId),
    grams,
  })),
  ...over,
});

describe("coverage", () => {
  it("gives the stock to the meals in their order", () => {
    const { meals, needs } = coverage(
      [meal({ 2: 60 }), meal({ 2: 60 }), meal({ 2: 60 })],
      [stocked(2, 100)],
      foods,
    );
    expect(meals.map((m) => m.foods[0]!.short)).toEqual([0, 20, 60]);
    expect(meals.map((m) => m.missing)).toEqual([0, 1, 1]);
    expect(needs).toMatchObject([
      { ingredientId: 2, needed: 180, inStock: 100, toBuy: 80 },
    ]);
  });

  it("adds up the places of a food", () => {
    const stock = [stocked(2, 40), stocked(2, 30, { place: "pantry" })];
    expect(coverage([meal({ 2: 70 })], stock, foods).needs[0]!.toBuy).toBe(0);
  });

  it("takes nothing from the stock for a meal already eaten", () => {
    const { meals, needs } = coverage(
      [meal({ 2: 500 }, { isEaten: true }), meal({ 2: 80 })],
      [stocked(2, 100)],
      foods,
    );
    expect(meals.map((m) => m.missing)).toEqual([0, 0]);
    expect(needs[0]).toMatchObject({ eaten: 500, needed: 80, toBuy: 0 });
  });

  it("ignores what floats leave behind", () => {
    const needs = [meal({ 2: 0.1 }), meal({ 2: 0.2 })];
    expect(coverage(needs, [stocked(2, 0.3)], foods).needs[0]!.toBuy).toBe(0);
  });

  it("counts whole packs: left to buy, saved by the stock, and the whole plan", () => {
    const { cost, needs } = coverage(
      [meal({ 2: 600 }, { isEaten: true }), meal({ 1: 1500, 2: 450 })],
      [stocked(1, 600), stocked(2, 450)],
      foods,
    );
    // Milk: 900 g to buy is one pack, 1500 g would be two. Oats: covered.
    expect(needs.map((n) => [n.ingredientId, n.packs, n.cents])).toEqual([
      [2, 0, 0],
      [1, 1, 105],
    ]);
    expect(cost).toEqual({ left: 105, saved: 105 + 139, whole: 210 + 417 });
  });

  it("says when a food has no price", () => {
    const { cost, needs } = coverage([meal({ 3: 20 })], [], foods);
    expect(needs[0]).toMatchObject({ toBuy: 20, cents: null, packs: null });
    expect(cost).toEqual({ left: 0, saved: 0, whole: 0 });
  });
});

describe("addStock", () => {
  const early = "2026-10-25";
  const late = "2026-11-02";

  it("adds a food that isn't there yet", () => {
    expect(addStock([], stocked(1, 500, { useBy: late }))).toEqual([
      stocked(1, 500, { useBy: late }),
    ]);
  });
  it("keeps the earlier date of a place that already has some", () => {
    const stock = [stocked(1, 100, { useBy: early })];
    expect(addStock(stock, stocked(1, 500, { useBy: late }))).toEqual([
      stocked(1, 600, { useBy: early }),
    ]);
    expect(addStock(stock, stocked(1, 500))[0]!.useBy).toBe(early);
    expect(
      addStock([stocked(1, 100)], stocked(1, 1, { useBy: late }))[0]!.useBy,
    ).toBe(late);
  });
  it("keeps the places apart", () => {
    const freezer = stocked(1, 200, { place: "freezer" });
    const stock = addStock([stocked(1, 100)], freezer);
    expect(stock).toHaveLength(2);
    expect(inStock(stock, 1)).toBe(300);
  });
});
