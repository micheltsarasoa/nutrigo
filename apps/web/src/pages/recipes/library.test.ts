import { expect, it } from "vitest";
import { meal, recipe, summary } from "./fixtures.ts";
import {
  ago,
  duration,
  type Filters,
  filterRecipes,
  filterWords,
  libraryOf,
  matchedFood,
  NO_FILTER,
  type Sort,
  sortRecipes,
  when,
} from "./library.ts";

const DAHL = recipe({
  id: 1,
  name: "Dahl",
  mealTypes: ["lunch", "dinner"],
  foods: [{ name: "Lentilles corail", secondName: "red lentils" }],
  kcalPerServing: 500,
  proteinPerServing: 20,
  isVeggie: true,
  totalMin: 35,
  lastCooked: "2026-10-01",
});
const EGG = recipe({
  id: 2,
  name: "Tartine à l’œuf",
  mealTypes: ["breakfast"],
  kcalPerServing: 300,
  proteinPerServing: 21,
  favourite: true,
  healthScore: 9,
  rating: 5,
  totalMin: 12,
});
const STEW = recipe({
  id: 3,
  name: "Bœuf bourguignon",
  mealTypes: ["dinner"],
  kcalPerServing: 700,
  proteinPerServing: 50,
  totalMin: null,
  uses: [meal()],
});
const ALL = [DAHL, EGG, STEW];

it.each<[string, Partial<Filters>, string[]]>([
  ["no filter", {}, ["Dahl", "Tartine à l’œuf", "Bœuf bourguignon"]],
  ["a word, without its accents", { query: "L’OEUF" }, [EGG.name]],
  ["an ingredient", { query: "lentilles" }, ["Dahl"]],
  ["its second name, with the recipe’s name", { query: "dahl red" }, ["Dahl"]],
  ["one of its meals", { meal: "dinner" }, ["Dahl", "Bœuf bourguignon"]],
  [
    "a quarter of the energy from protein",
    { tags: new Set(["protein"]) },
    [EGG.name, STEW.name],
  ],
  ["under 20 min", { tags: new Set(["quick"]) }, [EGG.name]],
  ["veggie", { tags: new Set(["veggie"]) }, ["Dahl"]],
  ["two at once", { tags: new Set(["quick", "favourite"]) }, [EGG.name]],
  ["this week", { tags: new Set(["week"]) }, [STEW.name]],
])("filters by %s", (_, filters, names) => {
  const found = filterRecipes(ALL, { ...NO_FILTER, ...filters });
  expect(found.map(({ name }) => name)).toEqual(names);
});

it.each<[Sort, number[]]>([
  ["name", [3, 1, 2]],
  ["kcal", [2, 1, 3]],
  ["protein", [3, 2, 1]],
  ["health", [2, 3, 1]],
  ["time", [2, 1, 3]],
  ["rating", [2, 3, 1]],
  ["cooked", [1, 3, 2]],
])("sorts by %s, then by name", (sort, ids) => {
  expect(sortRecipes(ALL, sort).map(({ id }) => id)).toEqual(ids);
});

it("names the ingredient found, not a word of the recipe", () => {
  expect(matchedFood(DAHL, "corail")).toBe("Lentilles corail");
  expect(matchedFood(DAHL, "dahl")).toBeUndefined();
});

it("says which filters are on", () => {
  const tags = new Set(["veggie", "quick"] as const);
  expect(filterWords({ query: "", meal: "dinner", tags })).toBe(
    "dinner + veggie + under 20 min",
  );
});

it("gives each recipe its meals in order, and the last day it was eaten", () => {
  const [porridge] = libraryOf(
    [summary()],
    [
      meal({ id: 1, date: "2026-10-23", slot: "dinner" }),
      meal({ id: 2, date: "2026-10-23", slot: "lunch", eatenAt: "x" }),
      meal({ id: 3, date: "2026-10-20", eatenAt: "x" }),
      meal({ id: 4, recipeId: 9 }),
    ],
  );
  expect(porridge!.uses.map(({ id }) => id)).toEqual([3, 2, 1]);
  expect(porridge!.lastCooked).toBe("2026-10-23");
});

it("writes dates and times in words", () => {
  expect(when(meal(), "2026-10-23")).toBe("Today dinner");
  expect(when(meal({ slot: "snack" }), "2026-10-22")).toBe("Fri snacks");
  expect(
    ["2026-10-23", "2026-10-22", "2026-10-11", "2026-10-02"].map((date) =>
      ago(date, "2026-10-23"),
    ),
  ).toEqual(["today", "yesterday", "12 days ago", "3 weeks ago"]);
  expect([5, 60, 75].map(duration)).toEqual(["5 min", "1 h", "1 h 15"]);
});
