import { coverage, type FridgeFood, type FridgeMeal } from "@nutrigo/shared";
import { expect, it } from "vitest";
import {
  groupMeals,
  inView,
  packGrams,
  passes,
  rowsOf,
  sortRows,
  soonest,
  unitGrams,
  unitOf,
} from "./fridge.ts";

const food = (id: number, name: string, more: Partial<FridgeFood> = {}) =>
  ({
    id,
    name,
    category: "veggies",
    defaultUnit: "g",
    ...more,
  }) as FridgeFood;
const meal = (id: number, foods: [number, number][], isEaten = false) =>
  ({
    id,
    date: "2026-10-23",
    slot: "dinner",
    servings: 1,
    isEaten,
    recipe: null,
    foods: foods.map(([ingredientId, grams]) => ({ ingredientId, grams })),
  }) satisfies FridgeMeal;

const foods = [
  food(1, "Riz"),
  food(2, "Épinards", { secondName: "Spinach" }),
  food(3, "Ail"),
  food(4, "Beurre"),
];
const stock = [
  { ingredientId: 1, place: "pantry", grams: 100, useBy: null },
  { ingredientId: 2, place: "fridge", grams: 20, useBy: "2026-10-30" },
  { ingredientId: 2, place: "freezer", grams: 10, useBy: "2026-10-25" },
  { ingredientId: 4, place: "fridge", grams: 50, useBy: "2026-11-02" },
] as const;
const result = coverage(
  [
    meal(1, [
      [1, 60],
      [2, 50],
    ]),
    meal(2, [[3, 5]]),
    meal(3, [[4, 10]], true),
  ],
  [...stock],
  foods,
);
const rows = rowsOf(foods, [...stock], result);
const names = (list: typeof rows) => list.map((row) => row.food.name);

it("says whether the stock covers the meals still to eat", () => {
  expect(rows.map(({ status }) => status)).toEqual([
    "Covered",
    "Partial",
    "Missing",
    "Unused",
  ]);
  expect(rows[3]!.uses).toEqual([]);
});

it("lists what is at home or to buy, and finds the second name", () => {
  expect(names(inView(rows, "stock", ""))).toEqual([
    "Riz",
    "Épinards",
    "Beurre",
  ]);
  expect(names(inView(rows, "buy", ""))).toEqual(["Épinards", "Ail"]);
  expect(names(inView(rows, "stock", " spin"))).toEqual(["Épinards"]);
});

it("filters by place and by status", () => {
  const passing = (filter: "All" | "fridge" | "Missing") =>
    names(rows.filter((row) => passes(row, filter)));
  expect(passing("All")).toHaveLength(4);
  expect(passing("fridge")).toEqual(["Épinards", "Beurre"]);
  expect(passing("Missing")).toEqual(["Ail"]);
});

it("sorts by date in the place shown, without a date last, then by name", () => {
  expect(soonest(rows[1]!)).toBe("2026-10-25");
  expect(soonest(rows[1]!, "fridge")).toBe("2026-10-30");
  expect(names(sortRows(rows, "Use first"))).toEqual([
    "Épinards",
    "Beurre",
    "Ail",
    "Riz",
  ]);
  expect(names(sortRows(rows, "Amount"))[0]).toBe("Épinards");
});

it("groups the foods planned on their own in the same meal", () => {
  const groups = groupMeals(result.meals);
  expect(groups.map(({ id }) => id)).toEqual([1, 3]);
  expect(groups[0]).toMatchObject({ missing: 2 });
  expect(groups[0]!.foods).toHaveLength(3);
});

it("weighs a unit and a pack", () => {
  const egg = food(5, "Œuf", {
    defaultUnit: "piece",
    gramsPerUnit: 60,
    pricePackQty: 6,
    pricePackUnit: "piece",
  });
  expect(unitGrams(egg, "piece")).toBe(60);
  expect(unitGrams(egg, "g")).toBe(1);
  expect(packGrams(egg)).toBe(360);
  expect(packGrams(foods[0]!)).toBeNull();
  // The weight of a piece is unknown: everything is in grams.
  const bun = { ...egg, gramsPerUnit: null };
  expect([unitOf(egg), unitOf(bun)]).toEqual(["piece", "g"]);
  expect(unitGrams(bun)).toBe(1);
  expect(packGrams(bun)).toBeNull();
});
