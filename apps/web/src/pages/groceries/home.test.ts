import type { FridgeFood, FridgeWeek, StockItem } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { itemOf } from "./fixtures.ts";
import { homeOf, linesFor } from "./home.ts";

const food = (
  id: number,
  name: string,
  over: Partial<FridgeFood> = {},
): FridgeFood => ({
  id,
  name,
  secondName: null,
  category: "dairy",
  defaultUnit: "g",
  gramsPerUnit: null,
  kcal100g: 60,
  protein100g: 10,
  carbs100g: 4,
  fat100g: 0,
  priceCents: 100,
  pricePackQty: 500,
  pricePackUnit: "g",
  source: "manual",
  updatedAt: "",
  archivedAt: null,
  ...over,
});
const egg = food(2, "Eggs", {
  category: "protein",
  defaultUnit: "piece",
  gramsPerUnit: 60,
  pricePackQty: 6,
  pricePackUnit: "piece",
});
const foods = [
  food(1, "Skyr"),
  egg,
  food(3, "Rice", { category: "grains", priceCents: null, pricePackQty: null }),
  food(4, "Milk", { defaultUnit: "ml", pricePackUnit: "ml" }),
];
const inFridge = (ingredientId: number, grams: number): StockItem => ({
  ingredientId,
  place: "fridge",
  grams,
  useBy: null,
});
const week = (stock: StockItem[]): FridgeWeek => ({
  foods,
  stock,
  meals: [
    {
      id: 1,
      date: "2026-10-01",
      slot: "dinner",
      servings: 1,
      isEaten: false,
      recipe: null,
      foods: [
        { ingredientId: 1, grams: 700 },
        { ingredientId: 2, grams: 120 },
        { ingredientId: 3, grams: 90 },
      ],
    },
  ],
});

it("says what the stock takes off the list", () => {
  const stock = [inFridge(1, 300), inFridge(2, 360)];
  const home = homeOf(week(stock), { subtracts: true, inFull: [] });
  // 1 pack of skyr in place of 2, and no eggs. Rice has no price.
  expect(home).toMatchObject({ toBuy: 2, savedCents: 200, covered: 1 });
  expect(
    home.foods.map(({ food, needed, inStock, isInFull }) => ({
      name: food.name,
      needed,
      inStock,
      isInFull,
    })),
  ).toEqual([
    { name: "Skyr", needed: 700, inStock: 300, isInFull: false },
    { name: "Eggs", needed: 120, inStock: 360, isInFull: false },
  ]);
});

it("counts a food bought in full as if there were none", () => {
  const stock = [inFridge(1, 300), inFridge(2, 360)];
  const some = homeOf(week(stock), { subtracts: true, inFull: [2] });
  expect(some).toMatchObject({ toBuy: 3, savedCents: 100, covered: 0 });
  expect(some.foods.map(({ isInFull }) => isInFull)).toEqual([false, true]);
  const all = homeOf(week(stock), { subtracts: false, inFull: [] });
  expect(all).toMatchObject({ toBuy: 3, savedCents: 0, covered: 0 });
  expect(all.foods.every(({ isInFull }) => isInFull)).toBe(true);
});

it("puts whole packs away, where there is some already", () => {
  const stock: StockItem[] = [{ ...inFridge(2, 60), place: "pantry" }];
  const lines = linesFor(
    [
      itemOf("Skyr", { quantity: 700 }),
      itemOf("Eggs", { ingredientId: 2, quantity: 120 }),
      itemOf("Rice", { ingredientId: 3, quantity: 90 }),
    ],
    week(stock),
  );
  expect(
    lines.map(({ food, grams, place }) => [food.name, grams, place]),
  ).toEqual([
    ["Skyr", 1000, "fridge"],
    ["Eggs", 360, "pantry"],
    ["Rice", 90, "pantry"],
  ]);
});

it("finds the food of an own item by its name, in a unit it can weigh", () => {
  const own = (label: string, over = {}) =>
    itemOf(label, { ingredientId: null, food: undefined, ...over });
  const lines = linesFor(
    [
      own("skyr", { quantity: 2, unit: "pack" }),
      own("Eggs", { quantity: 3, unit: "piece" }),
      own("Milk", { quantity: 250, unit: "ml" }),
      own("Skyr", { quantity: 1, unit: "piece" }),
      own("Rice", { quantity: 1, unit: "pack" }),
      own("Eggs", { quantity: null, unit: null }),
      own("Kitchen paper", { quantity: 1, unit: "piece" }),
    ],
    week([]),
  );
  expect(lines.map(({ food, grams }) => [food.name, grams])).toEqual([
    ["Skyr", 1000],
    ["Eggs", 180],
    ["Milk", 250],
  ]);
});
