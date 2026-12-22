import type { Ingredient, MealEntry } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { adviceFor } from "./advice.ts";
import { dayOf } from "../shared/day.ts";

const TODAY = "2026-10-23";
const GOAL = { kcal: 2200, carbs: 240, protein: 160, fat: 75 };
const AT_GOAL = { kcal: 2200, carbs: 240, protein: 160, fat: 75 };

const entry = (
  nutrition: Partial<MealEntry["nutrition"]>,
  over: Partial<MealEntry> = {},
): MealEntry => ({
  id: 1,
  isoWeek: "2026-W43",
  date: TODAY,
  slot: "lunch",
  position: 0,
  recipeId: 1,
  ingredientId: null,
  recipeName: "Bowl",
  servings: 1,
  kcalPerServing: 0,
  nutrition: { ...AT_GOAL, ...nutrition },
  category: null,
  eatenAt: "2026-10-23T12:00:00Z",
  ...over,
});
const planned = { eatenAt: null, slot: "dinner" as const };

const food = (
  id: number,
  name: string,
  category: Ingredient["category"],
  [kcal100g, carbs100g, protein100g, fat100g]: [number, number, number, number],
): Ingredient => ({
  id,
  name,
  category,
  kcal100g,
  carbs100g,
  protein100g,
  fat100g,
  source: "manual",
  defaultUnit: "g",
  updatedAt: "x",
});
const FOODS = [
  food(1, "Skyr", "dairy", [63, 4, 11, 0.2]),
  food(2, "Comté", "dairy", [410, 0.5, 27, 33]),
  food(3, "Chicken", "protein", [190, 0, 27, 9]),
  food(4, "Banana", "fruits", [89, 21, 1.1, 0.3]),
  food(5, "Olive oil", "others", [900, 0, 0, 100]),
  food(6, "Coconut milk", "others", [197, 3, 2, 20]),
  food(7, "Almonds", "others", [579, 9, 21, 50]),
];

const advice = (
  entries: MealEntry[],
  {
    date = TODAY,
    goal = GOAL as Parameters<typeof adviceFor>[1],
    foods = FOODS,
  } = {},
) =>
  adviceFor(dayOf(entries), goal, {
    date,
    today: TODAY,
    slot: "snack",
    foods,
    number: String,
  });

it("closes a protein gap with the food that costs the fewest kcal", () => {
  const { text, action } = advice([
    entry({ kcal: 1500, protein: 100 }),
    entry({ kcal: 500, protein: 38, carbs: 0, fat: 0 }, planned),
  ]);
  expect(text).toBe(
    "**22 g protein** still open after dinner. Skyr 200 g would close it for 126 kcal.",
  );
  expect(action).toEqual({
    label: "Add to Snacks",
    ingredientId: 1,
    quantity: 200,
  });
});

it("keeps the food within the kcal that are left", () => {
  const { text, action } = advice([entry({ kcal: 2100, protein: 100 })]);
  expect(text).toBe(
    "**60 g protein** still open today, with 100 kcal of room. Skyr 250 g fits: +28 g for 158 kcal.",
  );
  expect(action).toMatchObject({ quantity: 250 });
});

it("falls back to the largest gap: fruit for carbs, nuts or cheese for fat", () => {
  expect(advice([entry({ kcal: 1900, carbs: 200 })]).text).toContain("Banana");
  expect(advice([entry({ kcal: 1900, fat: 55 })]).text).toContain("Almonds");
});

it("names the gap alone when no food suits", () => {
  expect(advice([entry({ kcal: 1900, protein: 130 })], { foods: [] })).toEqual({
    text: "**30 g protein** still open today, with 300 kcal of room.",
  });
});

it("adds nothing when the day is on target", () => {
  expect(advice([entry({})]).text).toBe(
    "Right on plan: today you land within a few % of every goal. **Nothing to add.**",
  );
  expect(advice([entry({ carbs: 200 })]).text).toBe(
    "Calories land on target today. Carbs end **40 g** under goal: fine for one day, nothing to add.",
  );
  expect(advice([entry({ protein: 140 })]).text).toContain(
    "Protein ends **20 g**",
  );
});

it("over the goal, makes the largest planned food smaller", () => {
  const rice = {
    ...planned,
    ingredientId: 9,
    recipeId: null,
    recipeName: "Rice",
  };
  const perGram = { kcal: 2, carbs: 0.4, protein: 0, fat: 0 };
  const day = [
    entry({ kcal: 1900 }),
    entry(perGram, { ...rice, id: 2, servings: 250 }),
  ];
  expect(advice(day)).toEqual({
    text: "Dinner as planned puts you **200 kcal** over. Rice 250 g → **150 g** saves 200 kcal.",
    action: { label: "Use 150 g", entry: day[1], servings: 150 },
  });
});

it("over the goal, halves servings, or removes the food", () => {
  const dish = (kcal: number) => [
    entry({ kcal: 1900 }),
    entry({ kcal }, { ...planned, servings: 2, recipeName: "Curry" }),
  ];
  expect(advice(dish(250)).action).toMatchObject({
    label: "Use 1 serv.",
    servings: 1,
  });
  expect(
    advice([entry({ kcal: 2300 }), entry({ kcal: 300 }, planned)]).action,
  ).toMatchObject({ label: "Remove it", servings: 0 });
});

it("over the goal with nothing planned, changes nothing", () => {
  expect(advice([entry({ kcal: 2400 })])).toEqual({
    text: "**200 kcal** over today. Nothing to fix now: tomorrow’s plan stays as it is.",
  });
});

it("sums up a past day and a day to come", () => {
  expect(advice([entry({ kcal: 1100 })], { date: "2026-10-22" }).text).toBe(
    "Closed at **1100 kcal** (50% of goal). Protein reached **100%**, carbs 100%, fat 100%.",
  );
  expect(advice([entry({}, planned)], { date: "2026-10-24" }).text).toBe(
    "This day comes from your meal plan: **2200 kcal**, protein 160 of 160 g. You can mark meals eaten on the day.",
  );
});

it("leaves out the macros without a goal", () => {
  const goal = { kcal: 2200, carbs: null, protein: null, fat: null };
  expect(advice([entry({ kcal: 1000, protein: 10 })], { goal }).text).toContain(
    "Right on plan",
  );
  expect(advice([entry({})], { goal, date: "2026-10-22" }).text).toBe(
    "Closed at **2200 kcal** (100% of goal).",
  );
  expect(advice([entry({}, planned)], { goal, date: "2026-10-24" }).text).toBe(
    "This day comes from your meal plan: **2200 kcal**. You can mark meals eaten on the day.",
  );
});
