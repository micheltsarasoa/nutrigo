import { describe, expect, it } from "vitest";
import { summary } from "../recipes/fixtures.ts";
import { pantryAdvice } from "./advice.ts";
import { food } from "./fixtures.ts";
import {
  BY_NAME,
  cheapProteins,
  filterFoods,
  filterWords,
  heatOf,
  median,
  nextSort,
  NO_FILTER,
  pantryOf,
  sortFoods,
  sortName,
} from "./pantry.ts";

const pack = (cents: number, quantity: number, unit: "g" | "ml" | "piece") =>
  ({
    priceCents: cents,
    pricePackQty: quantity,
    pricePackUnit: unit,
  }) as const;
const WINE = food({
  id: 2,
  name: "Vin rouge",
  category: "others",
  kcal100g: 85,
  carbs100g: 2.6,
  protein100g: 0.1,
  fat100g: 0,
});
const EGG = food({
  id: 3,
  name: "Œuf",
  secondName: "egg",
  category: "protein",
  kcal100g: 140,
  carbs100g: 0.3,
  protein100g: 12.5,
  fat100g: 9.8,
  defaultUnit: "piece",
  gramsPerUnit: 50,
  source: "ciqual",
  ...pack(240, 6, "piece"),
});
const foods = pantryOf(
  [food(pack(139, 500, "g")), WINE, EGG],
  [summary({ name: "Porridge", foods: [{ name: "Oats" }] })],
);
const [oats, wine, egg] = foods;
const names = (list: typeof foods) => list.map(({ name }) => name);

describe("an ingredient of the pantry", () => {
  it("costs a price per 100 g and per 10 g of protein, from a pack in grams or in pieces", () => {
    expect(oats!.costPer100g).toBeCloseTo(27.8);
    expect(oats!.proteinCost).toBeCloseTo(20.59);
    expect(egg!.costPer100g).toBeCloseTo(80);
    expect(wine!.costPer100g).toBeNull();
  });

  it("has no price when a piece has no weight", () => {
    const [clove] = pantryOf([food(pack(100, 4, "piece"))], []);
    expect(clove!.costPer100g).toBeNull();
  });

  it("has no protein cost under 5 g of protein", () => {
    const [rice] = pantryOf(
      [food({ protein100g: 4.9, ...pack(100, 100, "g") })],
      [],
    );
    expect(rice!.proteinCost).toBeNull();
  });

  it("is to check when its kcal are more than 15% from its macros, but not for 5 kcal", () => {
    expect(foods.map(({ isOff }) => isOff)).toEqual([false, true, false]);
    const [leaf] = pantryOf(
      [food({ kcal100g: 15, carbs100g: 2.5, protein100g: 0, fat100g: 0 })],
      [],
    );
    expect(leaf!.isOff).toBe(false);
  });

  it("knows the recipes that use it", () => {
    expect(foods.map(({ recipes }) => recipes.length)).toEqual([1, 0, 0]);
  });
});

describe("filters", () => {
  const find = (change: Partial<typeof NO_FILTER>) =>
    names(filterFoods(foods, { ...NO_FILTER, ...change }));

  it("searches the name and the other names, without accents", () => {
    expect(find({ query: "oeuf" })).toEqual(["Œuf"]);
    expect(find({ query: "EGG" })).toEqual(["Œuf"]);
    expect(find({ query: "rouge oats" })).toEqual([]);
  });

  it("keeps a category, and every tag asked for", () => {
    expect(find({ category: "others" })).toEqual(["Vin rouge"]);
    expect(find({ tags: new Set(["unused", "imported"]) })).toEqual(["Œuf"]);
    expect(
      filterWords({
        query: "",
        category: "dairy",
        tags: new Set(["unused", "check"]),
      }),
    ).toBe("dairy, unused, kcal to check");
  });
});

describe("sort", () => {
  it("goes by name, French letters in their place", () => {
    expect(names(sortFoods(foods, BY_NAME))).toEqual([
      "Oats",
      "Œuf",
      "Vin rouge",
    ]);
  });

  it("puts the missing values last, both ways", () => {
    for (const isDown of [true, false])
      expect(sortFoods(foods, { key: "price", isDown }).at(-1)!.name).toBe(
        "Vin rouge",
      );
  });

  it("starts from the highest figure, or the lowest price, then turns round", () => {
    const first = nextSort(BY_NAME, "kcal");
    expect(sortName(first)).toBe("Calories, highest first");
    expect(sortName(nextSort(first, "kcal"))).toBe("Calories, lowest first");
    expect(sortName(nextSort(BY_NAME, "price"))).toBe("Price, cheapest first");
  });
});

describe("figures", () => {
  it("the cheapest proteins leave out what has little protein", () => {
    const [flour] = pantryOf(
      [food({ carbs100g: 90, ...pack(1, 1000, "g") })],
      [],
    );
    expect(names(cheapProteins([...foods, flour!]))).toEqual(["Œuf"]);
  });

  it("the median is the middle one, or between the two in the middle", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBe(0);
  });

  it("colours the cheapest and the priciest proteins", () => {
    const heat = heatOf(
      [10, 20, 30, 40, 50].map((proteinCost) => ({ ...oats!, proteinCost })),
    );
    expect([10, 30, 40, 50].map(heat)).toEqual([
      "cheap",
      "fair",
      null,
      "pricey",
    ]);
  });
});

describe("the advice", () => {
  it("goes from an empty pantry to the kcal to check, the unused ones, then nothing to do", () => {
    expect(pantryAdvice([], undefined).action.kind).toBe("import");
    expect(pantryAdvice(foods, oats)).toMatchObject({
      text: expect.stringContaining("15%: Vin rouge."),
      action: { tag: "check" },
    });
    expect(pantryAdvice([oats!, egg!], oats)).toMatchObject({
      text: "**1 ingredient** is in no recipe. It is safe to delete.",
      action: { tag: "unused" },
    });
    expect(pantryAdvice([oats!], oats).action).toEqual({
      kind: "open",
      id: 1,
    });
  });
});
