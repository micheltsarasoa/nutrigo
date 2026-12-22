import type { Ingredient, MealEntry, RecipeSummary } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import { foodsOf, isValid, parseQuick, searchFoods } from "./foods.ts";

const food = (id: number, name: string) =>
  ({
    id,
    name,
    category: "dairy",
    source: "ciqual",
    kcal100g: 60,
    carbs100g: 4,
    protein100g: 10,
    fat100g: 0,
  }) as Ingredient;
const dahl = {
  id: 1,
  name: "Dahl de lentilles",
  kcalPerServing: 500,
  carbsPerServing: 60,
  proteinPerServing: 25,
  fatPerServing: 12,
} as RecipeSummary;
const eaten = {
  id: 9,
  date: "2026-09-29",
  ingredientId: 2,
  recipeId: null,
  servings: 100,
  eatenServings: 150,
  eatenAt: "x",
} as MealEntry;

const { foods, recent } = foodsOf(
  [food(1, "Bœuf haché"), food(2, "Skyr nature"), food(3, "Crème de skyr")],
  [dahl],
  [eaten],
);

describe("foodsOf", () => {
  it("merges ingredients and recipes, sorted by name", () => {
    expect(foods.map((f) => f.name)).toEqual([
      "Bœuf haché",
      "Crème de skyr",
      "Dahl de lentilles",
      "Skyr nature",
    ]);
  });

  it("proposes the quantity last eaten, else 100 g or 1 serving", () => {
    expect(foods.map((f) => f.usual)).toEqual([100, 100, 1, 150]);
    expect(recent.map((f) => f.name)).toEqual(["Skyr nature"]);
  });

  it("gives the nutrition per gram, or per serving", () => {
    expect(recent[0]!.nutrition.kcal).toBeCloseTo(0.6);
    expect(foods[2]!.nutrition).toEqual({
      kcal: 500,
      carbs: 60,
      protein: 25,
      fat: 12,
    });
  });
});

describe("searchFoods", () => {
  const names = (query: string) => searchFoods(foods, query).map((f) => f.name);

  it("puts the names that start with the word first", () => {
    expect(names("skyr")).toEqual(["Skyr nature", "Crème de skyr"]);
  });
  it("ignores accents, capitals and ligatures", () => {
    expect(names("CREME")).toEqual(["Crème de skyr"]);
    expect(names("boeuf")).toEqual(["Bœuf haché"]);
  });
  it("needs every word", () => {
    expect(names("dahl lent")).toEqual(["Dahl de lentilles"]);
    expect(names("dahl skyr")).toEqual([]);
  });
});

describe("parseQuick", () => {
  it.each([
    ["skyr 150 breakfast", "skyr", 150, "breakfast"],
    ["150g skyr petit-déj", "skyr", 150, "breakfast"],
    ["dahl 1,5 dîner", "dahl", 1.5, "dinner"],
    ["pomme goûter", "pomme", null, "snack"],
    ["poulet rôti déjeuner", "poulet roti", null, "lunch"],
    ["skyr", "skyr", null, null],
    ["", "", null, null],
  ])("reads %o", (text, term, amount, slot) => {
    expect(parseQuick(text)).toEqual({ term, amount, slot });
  });
});

describe("isValid", () => {
  const [beef, , recipe] = foods;
  it("takes 1 to 5000 g, or 0.5 to 20 servings by halves", () => {
    expect([0, 0.5, 1, 5000, 5001, NaN].map((n) => isValid(beef!, n))).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
    expect([0.4, 0.5, 1.2, 20, 21].map((n) => isValid(recipe!, n))).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });
});
