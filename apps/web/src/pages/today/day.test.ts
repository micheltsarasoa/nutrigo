import type { MealEntry } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { dayOf, headline } from "./day.ts";

const TODAY = "2026-10-23";
const goal = { kcal: 2000, carbs: 200, protein: 100, fat: 50 };

const entry = (over: Partial<MealEntry>): MealEntry => ({
  id: 1,
  isoWeek: "2026-W43",
  date: TODAY,
  slot: "lunch",
  position: 0,
  recipeId: 1,
  ingredientId: null,
  recipeName: "Bowl",
  servings: 1,
  kcalPerServing: 500,
  nutrition: { kcal: 500, carbs: 50, protein: 25, fat: 10 },
  category: null,
  ...over,
});
const eatenAt = "2026-10-23T12:00:00Z";

it("adds up what is eaten and what is still planned, per meal and for the day", () => {
  const day = dayOf([
    entry({ slot: "breakfast", servings: 2, eatenServings: 1, eatenAt }),
    entry({ slot: "dinner", servings: 1.5 }),
  ]);
  expect(day.eaten).toEqual({ kcal: 500, carbs: 50, protein: 25, fat: 10 });
  expect(day.planned.kcal).toBe(750);
  expect(day.meals.map((m) => [m.slot, m.eaten.kcal, m.planned.kcal])).toEqual([
    ["breakfast", 500, 0],
    ["lunch", 0, 0],
    ["snack", 0, 0],
    ["dinner", 0, 750],
  ]);
});

it.each([
  [
    "on pace",
    TODAY,
    [entry({ eatenAt }), entry({ slot: "dinner" })],
    "On pace for 1000 kcal with dinner as planned",
  ],
  [
    "nothing eaten, but a plan",
    TODAY,
    [entry({})],
    "On pace for 500 kcal with lunch as planned",
  ],
  ["nothing at all", TODAY, [], "Nothing logged yet today"],
  ["all eaten", TODAY, [entry({ eatenAt })], "25% of today’s goal so far"],
  ["over", TODAY, [entry({ servings: 5, eatenAt })], "500 kcal over your goal"],
  [
    "past",
    "2026-10-22",
    [entry({ eatenAt })],
    "Closed at 500 kcal, 25% of goal",
  ],
  [
    "past and over",
    "2026-10-22",
    [entry({ servings: 5, eatenAt })],
    "Closed 500 kcal over goal",
  ],
  ["future", "2026-10-24", [entry({})], "Planned: 500 kcal, 25% of your goal"],
])("headline: %s", (_case, date, entries, text) => {
  expect(headline(dayOf(entries), date, TODAY, goal, String)).toBe(text);
});

it("headline without targets doesn't mention a goal", () => {
  expect(
    headline(dayOf([entry({ eatenAt })]), TODAY, TODAY, null, String),
  ).toBe("500 kcal eaten so far");
});
