import { z } from "zod";
import { IsoDate, plannedKcal } from "./plan.ts";
import { MealType } from "./recipes.ts";
import type { Targets } from "./diary.ts";

type Choice = {
  id: number;
  name: string;
  mealTypes: readonly MealType[];
  nutritionPerServing: { kcal: number; protein: number };
};
type Existing = {
  date: string;
  slot: MealType;
  recipeId: number | null;
  servings: number;
  kcalPerServing: number;
  proteinPerServing?: number;
};
export const SuggestedMeal = z.object({
  date: IsoDate,
  slot: MealType,
  recipeId: z.number().int(),
  name: z.string(),
  servings: z.number(),
  kcal: z.number(),
  protein: z.number(),
  /** The kcal left for this meal, which the choice comes close to. */
  aimKcal: z.number(),
});
export type SuggestedMeal = z.infer<typeof SuggestedMeal>;

/** The part of the day's kcal each meal usually brings. */
export const MEAL_SHARE: Record<MealType, number> = {
  breakfast: 0.22,
  lunch: 0.34,
  snack: 0.12,
  dinner: 0.32,
};
/** The most a suggestion takes, even when the day has more room. */
const MAX_SHARE: Record<MealType, number> = {
  breakfast: 0.32,
  lunch: 0.42,
  snack: 0.2,
  dinner: 0.42,
};
const PORTIONS = [1, 0.5, 1.5, 2];

export function suggestMeals(
  days: readonly string[],
  today: string,
  recipes: readonly Choice[],
  entries: readonly Existing[],
  target: Targets | null,
): SuggestedMeal[] {
  if (!target) return [];
  const repeats = new Map<number, number>();
  const count = (id: number) => repeats.get(id) ?? 0;
  for (const entry of entries)
    if (entry.recipeId) repeats.set(entry.recipeId, count(entry.recipeId) + 1);
  const results: SuggestedMeal[] = [];
  for (const date of days.filter((day) => day >= today)) {
    const here = entries.filter((entry) => entry.date === date);
    const open = MealType.options.filter(
      (slot) => !here.some((entry) => entry.slot === slot),
    );
    const missingKcal = target.kcal - plannedKcal(here);
    if (!open.length || missingKcal < 120) continue;
    const missingProtein = Math.max(
      0,
      (target.protein ?? 0) -
        here.reduce(
          (sum, e) => sum + (e.proteinPerServing ?? 0) * e.servings,
          0,
        ),
    );
    const used = new Set(here.map((entry) => entry.recipeId));
    const total = open.reduce((sum, slot) => sum + MEAL_SHARE[slot], 0);
    for (const slot of open) {
      const desiredKcal = Math.min(
        (missingKcal * MEAL_SHARE[slot]) / total,
        target.kcal * MAX_SHARE[slot],
      );
      const desiredProtein = (missingProtein * MEAL_SHARE[slot]) / total;
      let best: { score: number; meal: SuggestedMeal } | undefined;
      for (const recipe of recipes) {
        if (
          !recipe.mealTypes.includes(slot) ||
          used.has(recipe.id) ||
          recipe.nutritionPerServing.kcal <= 0
        )
          continue;
        for (const servings of PORTIONS) {
          const kcal = recipe.nutritionPerServing.kcal * servings;
          const protein = recipe.nutritionPerServing.protein * servings;
          const score =
            Math.abs(kcal - desiredKcal) / desiredKcal +
            (0.5 * Math.max(0, desiredProtein - protein)) /
              Math.max(desiredProtein, 10) +
            0.12 * count(recipe.id) +
            0.05 * Number(servings !== 1) +
            0.08 * Number(servings > 1.5);
          if (!best || score < best.score)
            best = {
              score,
              meal: {
                date,
                slot,
                recipeId: recipe.id,
                name: recipe.name,
                servings,
                kcal,
                protein,
                aimKcal: desiredKcal,
              },
            };
        }
      }
      if (best) {
        results.push(best.meal);
        used.add(best.meal.recipeId);
        repeats.set(best.meal.recipeId, count(best.meal.recipeId) + 1);
      }
    }
  }
  return results;
}
