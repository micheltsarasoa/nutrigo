import {
  type Macros,
  MealType,
  type Plan,
  type MealEntry,
} from "@nutrigo/shared";
import { sum } from "../shared/day.ts";

/** The part of the day's kcal each meal usually brings. */
export const MEAL_SHARE: Record<MealType, number> = {
  breakfast: 0.22,
  lunch: 0.34,
  snack: 0.12,
  dinner: 0.32,
};

/** From 10% under the goal to 5% over is on target. */
export const TARGET_ZONE = { from: 0.9, to: 1.05 };

export type DayStatus = "empty" | "under" | "on" | "over";
export function dayStatus(kcal: number, goal: number): DayStatus {
  if (kcal <= 0) return "empty";
  if (kcal < goal * TARGET_ZONE.from) return "under";
  return kcal <= goal * TARGET_ZONE.to ? "on" : "over";
}

/** The seven days with their totals, eaten and planned together. */
export const weekOf = (plan: Plan) =>
  plan.days.map(({ date, slots }) => {
    const meals = MealType.options.map((slot) => ({
      slot,
      entries: slots[slot],
      kcal: sum(slots[slot]).kcal,
    }));
    const entries: MealEntry[] = meals.flatMap((meal) => meal.entries);
    return { date, meals, entries, total: sum(entries) };
  });
export type WeekDay = ReturnType<typeof weekOf>[number];

/** The figures of the green card. Days without a meal don't lower the average. */
export function summaryOf(week: WeekDay[], goal: number) {
  const filled = week.filter((day) => day.entries.length);
  const total = sum(filled.flatMap((day) => day.entries));
  const mean = (value: number) => value / filled.length;
  const count = (status: DayStatus) =>
    week.filter((day) => dayStatus(day.total.kcal, goal) === status).length;
  return {
    average: filled.length
      ? {
          kcal: mean(total.kcal),
          carbs: mean(total.carbs),
          protein: mean(total.protein),
          fat: mean(total.fat),
        }
      : null,
    onTarget: count("on"),
    over: count("over"),
    filledSlots: week
      .flatMap((day) => day.meals)
      .filter((meal) => meal.entries.length).length,
  };
}

/** Where the energy comes from, as shares of 1. */
export function energySplit({ carbs, protein, fat }: Omit<Macros, "kcal">) {
  const all = carbs * 4 + protein * 4 + fat * 9 || 1;
  return {
    carbs: (carbs * 4) / all,
    protein: (protein * 4) / all,
    fat: (fat * 9) / all,
  };
}
