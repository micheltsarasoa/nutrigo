import type { ShoppingItem } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import {
  filterItems,
  kcalOf,
  nextQuantity,
  packsOf,
  piecesOf,
  sortItems,
  totalsOf,
} from "./list.ts";

const item = (
  label: string,
  over: Partial<ShoppingItem> = {},
): ShoppingItem => ({
  id: 1,
  ingredientId: 1,
  label,
  category: "grains",
  quantity: 100,
  unit: "g",
  estCostCents: 100,
  actualCostCents: null,
  purchasedAt: null,
  updatedAt: "",
  ...over,
});
const BOUGHT = { purchasedAt: "2026-10-19T18:00:00.000Z" };
const food = {
  secondName: null,
  kcal100g: 50,
  defaultUnit: "g",
  gramsPerUnit: null,
  priceCents: null,
  pricePackQty: null,
  pricePackUnit: null,
} as const;
const names = (items: ShoppingItem[]) => items.map(({ label }) => label);

describe("what an item is made of", () => {
  const eggs = item("Eggs", {
    quantity: 150,
    food: {
      ...food,
      defaultUnit: "piece",
      gramsPerUnit: 55,
      priceCents: 300,
      pricePackQty: 6,
      pricePackUnit: "piece",
    },
  });
  it("counts kcal, pieces and packs", () => {
    expect(kcalOf(eggs)).toBe(75);
    expect(piecesOf(eggs)).toBe(3);
    expect(packsOf(eggs)).toMatchObject({ count: 1, quantity: 6 });
    expect(packsOf(eggs)!.unused).toBeCloseTo(0.545, 3);
  });
  it("knows none of it for an item of your own", () => {
    const paper = item("Paper", { ingredientId: null });
    expect([kcalOf(paper), piecesOf(paper), packsOf(paper)]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe("totalsOf", () => {
  const totals = totalsOf([
    item("Oats", { ...BOUGHT, actualCostCents: 120, food }),
    item("Milk", { category: "dairy", ...BOUGHT }),
    item("Paper", { category: "others", estCostCents: null }),
    item("Leek", { category: "veggies", estCostCents: 250 }),
    item("Oil", { atHome: true, estCostCents: 900, food }),
  ]);

  it("leaves what is at home out of the money and the progress", () => {
    expect(totals).toMatchObject({
      count: 5,
      toBuy: 4,
      bought: 2,
      atHome: 1,
      estimate: 450,
      left: 250,
      unpriced: 1,
      kcal: 100,
    });
  });
  it("compares what was paid with the estimate of the same items", () => {
    expect(totals).toMatchObject({ paid: 120, priced: 1, estimateOfPaid: 100 });
  });
  it("costs an aisle what was paid, or else the estimate", () => {
    expect(totals.aisles.map(({ key, cost }) => [key, cost])).toEqual([
      ["veggies", 250],
      ["grains", 120],
      ["dairy", 100],
      ["others", 0],
    ]);
  });
  it("is done when everything to buy is bought", () => {
    expect(totals.isDone).toBe(false);
    expect(
      totalsOf([item("Oats", BOUGHT), item("Oil", { atHome: true })]).isDone,
    ).toBe(true);
    expect(totalsOf([]).isDone).toBe(false);
  });
});

describe("filterItems", () => {
  const items = [
    item("Bœuf", { category: "protein" }),
    item("Flocons d’avoine", { food: { ...food, secondName: "Oats" } }),
    item("Kitchen paper", { ...BOUGHT, category: "others" }),
  ];
  const all = { query: "", category: null, hideDone: false };

  it("finds a name, a second name or a category, without accents", () => {
    const find = (query: string) =>
      names(filterItems(items, { ...all, query }));
    expect(find("boeuf")).toEqual(["Bœuf"]);
    expect(find("oats")).toEqual(["Flocons d’avoine"]);
    expect(find("others paper")).toEqual(["Kitchen paper"]);
    expect(find("paper oats")).toEqual([]);
  });
  it("keeps one category, or what is left to buy", () => {
    expect(names(filterItems(items, { ...all, category: "protein" }))).toEqual([
      "Bœuf",
    ]);
    expect(names(filterItems(items, { ...all, hideDone: true }))).toEqual([
      "Bœuf",
      "Flocons d’avoine",
    ]);
  });
});

describe("sortItems", () => {
  const items = [
    item("Milk", { category: "dairy", quantity: 900 }),
    item("Leek", { category: "veggies", ...BOUGHT, actualCostCents: 300 }),
    item("Carrot", { category: "veggies", estCostCents: 90 }),
    item("Beans", { category: "veggies", atHome: true }),
  ];
  it.each([
    ["aisle", ["Carrot", "Leek", "Beans", "Milk"]],
    ["name", ["Beans", "Carrot", "Leek", "Milk"]],
    ["cost", ["Leek", "Beans", "Milk", "Carrot"]],
    ["quantity", ["Milk", "Beans", "Carrot", "Leek"]],
    ["status", ["Carrot", "Milk", "Leek", "Beans"]],
  ] as const)("by %s", (sort, expected) => {
    expect(names(sortItems(items, sort))).toEqual(expected);
  });
});

describe("nextQuantity", () => {
  it.each([
    [180, "g", 1, 190],
    [933.33, "g", 1, 950],
    [933.33, "g", -1, 900],
    [1000, "ml", 1, 1100],
    [10, "g", -1, null],
    [2, "piece", 1, 3],
    [1, "piece", -1, null],
  ] as const)("%s %s, %s → %s", (quantity, unit, way, expected) => {
    expect(nextQuantity(quantity, unit, way)).toBe(expected);
  });
});
