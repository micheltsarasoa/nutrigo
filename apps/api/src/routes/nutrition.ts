import {
  IsoDate,
  IsoWeek,
  dayNutrition,
  nextMealId,
  nutritionPerGram,
  weekNutrition,
  type Targets,
} from "@nutrigo/shared";
import { eq, inArray, type SQL } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { ingredient, mealEntry, recipe, targets } from "../db/schema.ts";
import { validationFailed } from "./http.ts";
import { loadRecipes } from "./recipes.ts";
import { z } from "zod";

// SPEC-004 §5. The week answer also carries the kcal target (null until saved, AC-6).
export function nutritionRoutes(db: Db, now: () => Date = () => new Date()) {
  const load = (where: SQL) => {
    const entries = db.select().from(mealEntry).where(where).all();
    const ids = [...new Set(entries.flatMap((e) => e.recipeId ?? []))];
    const recipes = Object.fromEntries(
      loadRecipes(db, inArray(recipe.id, ids)).map((r) => [
        r.id,
        r.nutritionPerServing,
      ]),
    );
    const foods = Object.fromEntries(
      db
        .select()
        .from(ingredient)
        .where(
          inArray(
            ingredient.id,
            entries.flatMap((e) => e.ingredientId ?? []),
          ),
        )
        .all()
        .map((food) => [food.id, nutritionPerGram(food)]),
    );
    const row = db.select().from(targets).where(eq(targets.id, 1)).get();
    const goal: Targets | null = row
      ? {
          kcal: row.kcal,
          carbs: row.carbsG,
          protein: row.proteinG,
          fat: row.fatG,
        }
      : null;
    return { entries, recipes, foods, goal };
  };

  return new Hono()
    .get("/day/:date", (c) => {
      const p = z.object({ date: IsoDate }).safeParse(c.req.param());
      if (!p.success) return validationFailed(c, p.error);
      const { entries, recipes, foods, goal } = load(
        eq(mealEntry.date, p.data.date),
      );
      const at = now();
      const local = new Date(at.getTime() - at.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16); // the server's local "YYYY-MM-DDTHH:MM"
      const daily = dayNutrition(entries, recipes, goal, foods);
      const stillPlanned = dayNutrition(
        entries.filter((entry) => !entry.eatenAt),
        recipes,
        goal,
        foods,
      );
      return c.json({
        ...daily,
        projected: daily.eaten.kcal + stillPlanned.planned.kcal,
        nextMealId: nextMealId(entries, local),
      });
    })
    .get("/week/:isoWeek", (c) => {
      const p = z.object({ isoWeek: IsoWeek }).safeParse(c.req.param());
      if (!p.success) return validationFailed(c, p.error);
      const { entries, recipes, foods, goal } = load(
        eq(mealEntry.isoWeek, p.data.isoWeek),
      );
      const at = now();
      const today = new Date(at.getTime() - at.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
      return c.json({
        ...weekNutrition(entries, recipes, p.data.isoWeek, today, foods),
        target: goal?.kcal ?? null,
      });
    });
}
