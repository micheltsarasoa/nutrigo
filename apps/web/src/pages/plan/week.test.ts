import type { MealEntry, MealType, Plan } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { energySplit } from "../shared/day.ts";
import { dayStatus, summaryOf, weekOf } from "./week.ts";

const meal = (slot: MealType, kcal: number) =>
  ({
    slot,
    servings: 1,
    nutrition: { kcal, carbs: kcal / 8, protein: kcal / 16, fat: kcal / 36 },
  }) as MealEntry;

const planOf = (...days: MealEntry[][]): Plan => ({
  isoWeek: "2026-W43",
  days: days.map((entries, i) => ({
    date: `2026-10-${19 + i}`,
    slots: Object.fromEntries(
      ["breakfast", "lunch", "snack", "dinner"].map((slot) => [
        slot,
        entries.filter((e) => e.slot === slot),
      ]),
    ) as Plan["days"][number]["slots"],
  })),
});

it.each([
  [0, "empty"],
  [1799, "under"],
  [1800, "on"],
  [2100, "on"],
  [2101, "over"],
])("%i kcal for a goal of 2000 is %s", (kcal, status) => {
  expect(dayStatus(kcal, 2000)).toBe(status);
});

it("adds up each day, eaten or not", () => {
  const [day] = weekOf(
    planOf([
      { ...meal("lunch", 600), eatenAt: "2026-10-19T12:00:00Z" },
      meal("dinner", 400),
    ]),
  );
  expect(day!.total.kcal).toBe(1000);
  expect(day!.meals.map((m) => m.kcal)).toEqual([0, 600, 0, 400]);
});

it("sums up the week over the days with a meal", () => {
  const week = weekOf(
    planOf(
      [meal("lunch", 1000), meal("dinner", 1000)],
      [meal("lunch", 3000)],
      [],
    ),
  );
  expect(summaryOf(week, 2000)).toMatchObject({
    average: { kcal: 2500 },
    onTarget: 1,
    over: 1,
    filledSlots: 3,
  });
});

it("an empty week has no average", () => {
  expect(summaryOf(weekOf(planOf([], [])), 2000).average).toBeNull();
});

it("splits the energy: 4 kcal per gram of carbs and protein, 9 of fat", () => {
  expect(energySplit({ carbs: 100, protein: 100, fat: 0 })).toEqual({
    carbs: 0.5,
    protein: 0.5,
    fat: 0,
  });
});
