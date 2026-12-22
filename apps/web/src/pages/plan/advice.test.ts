import type { Macros, MealEntry, SuggestedMeal } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { weekAdvice } from "./advice.ts";
import type { WeekDay } from "./week.ts";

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
