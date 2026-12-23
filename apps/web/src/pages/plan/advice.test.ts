import type { Macros, MealEntry, SuggestedMeal } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { dayAdvice, weekAdvice } from "./advice.ts";
import type { WeekDay } from "../shared/week.ts";

const GOAL = { kcal: 2000, carbs: 200, protein: 100, fat: 50 };

/** A week from its kcal per day, Monday 19 Oct first. */
const weekOf = (kcal: number[], protein = 100) =>
  kcal.map((value, i) => {
    const total: Macros = { kcal: value, carbs: 0, protein, fat: 0 };
    return {
      date: `2026-10-${19 + i}`,
      meals: [],
      entries: value ? [{ servings: 1, nutrition: total } as MealEntry] : [],
      total,
    };
  });
const gap = (date: string) => ({ date }) as SuggestedMeal;

const adviceOn = (today: string, week: WeekDay[], gaps: SuggestedMeal[] = []) =>
  weekAdvice(week, GOAL, { today, gaps, weekNumber: 43, number: String });

const EMPTY = weekOf([0, 0, 0, 0, 0, 0, 0]);
const FINE = [2000, 2000, 2000, 2000, 2000, 2000, 2000];

it.each([
  ["an empty week to come", "2026-10-12", EMPTY, "**Week 43 is empty.**"],
  ["an empty past week", "2026-11-01", EMPTY, "Nothing was logged this week."],
  [
    "a day to come over the goal",
    "2026-10-21",
    weekOf([2000, 2000, 2000, 2000, 2300, 2000, 2000]),
    "**Friday is 300 kcal over.** Lower a serving or move a dish to a lighter day.",
  ],
  [
    "low protein",
    "2026-10-21",
    weekOf(FINE, 80),
    "Protein averages **80 g** a day, 20 g under goal. Try the high-protein filter in the drawer.",
  ],
  [
    "low protein in a past week",
    "2026-11-01",
    weekOf(FINE, 80),
    "Protein averaged **80 g** a day, 20 g under goal.",
  ],
  [
    "a past day over, the rest on target",
    "2026-10-21",
    weekOf([2300, 2000, 2000, 2000, 2000, 2000, 2000]),
    "**Balanced plan ahead.** Monday went over, the days left are on track.",
  ],
  [
    "every day on target",
    "2026-10-21",
    weekOf(FINE),
    "**Balanced week.** Every planned day sits in the target zone.",
  ],
  [
    "days outside the zone",
    "2026-11-01",
    weekOf([2300, 1000, 2000, 2000, 2000, 1000, 2000]),
    "**4 of 7 days on target.** Under: Tue, Sat. Over: Mon.",
  ],
])("%s", (_case, today, week, text) => {
  expect(adviceOn(today, week)).toContain(text);
});

it("names the days with empty slots", () => {
  const week = weekOf(FINE);
  expect(
    adviceOn("2026-10-23", week, [
      gap("2026-10-23"),
      gap("2026-10-23"),
      gap("2026-10-25"),
    ]),
  ).toBe(
    "**3 empty slots** from today on (Fri, Sun). Fill them to bring those days into the target zone.",
  );
  expect(adviceOn("2026-10-23", week, [gap("2026-10-24")])).toBe(
    "**1 empty slot** from Saturday on (Sat). Fill it to bring that day into the target zone.",
  );
});

const dish = (name: string, kcal: number, protein = 100) =>
  ({
    recipeName: name,
    servings: 1,
    nutrition: { kcal, carbs: 0, protein, fat: 0 },
  }) as MealEntry;
const dayWith = (...entries: MealEntry[]) => ({
  date: "2026-10-23",
  meals: (["breakfast", "lunch", "snack", "dinner"] as const).map(
    (slot, i) => ({
      slot,
      entries: entries[i] ? [entries[i]] : [],
      kcal: entries[i]?.nutrition.kcal ?? 0,
    }),
  ),
  entries,
  total: {
    kcal: entries.reduce((sum, e) => sum + e.nutrition.kcal, 0),
    carbs: 0,
    protein: entries.reduce((sum, e) => sum + e.nutrition.protein, 0),
    fat: 0,
  },
});

it.each([
  [
    "empty",
    "2026-10-23",
    dayWith(),
    "Nothing planned. Drag recipes here or use Fill gaps.",
  ],
  ["empty and past", "2026-10-24", dayWith(), "Nothing logged on this day."],
  [
    "over",
    "2026-10-23",
    dayWith(dish("Dahl", 1000), dish("Pie", 1400)),
    "400 kcal over. Halving Pie brings it to 1700 kcal.",
  ],
  [
    "over and past",
    "2026-10-24",
    dayWith(dish("Dahl", 1000), dish("Pie", 1400)),
    "400 kcal over. The biggest item was Pie (1400 kcal).",
  ],
  [
    "under with empty meals",
    "2026-10-23",
    dayWith(dish("Dahl", 700), dish("Pie", 700), dish("Nuts", 100)),
    "500 kcal left with dinner empty. Fill gaps would add Soup.",
  ],
  [
    "under and short of protein",
    "2026-10-24",
    dayWith(dish("Dahl", 1500, 60)),
    "500 kcal under goal, and protein is 40 g short.",
  ],
  [
    "on target",
    "2026-10-23",
    dayWith(dish("Dahl", 2000)),
    "On target with balanced macros.",
  ],
])("a day %s", (_case, today, day, text) => {
  expect(
    dayAdvice(day, GOAL, {
      today,
      gaps: [{ date: "2026-10-23", name: "Soup" } as SuggestedMeal],
      number: String,
    }),
  ).toBe(text);
});
