import { z } from "zod";
import { weekDays, type Macros } from "./plan.ts";
import { MealType } from "./recipes.ts";

// SPEC-004 §5 and §7. Values are never rounded here; rounding is for display only.
const macro = z.number().min(0).nullish();
export const Targets = z.object({
  kcal: z.number().int().positive(),
  carbs: macro,
  protein: macro,
  fat: macro,
});
export type Targets = z.infer<typeof Targets>;
/** `note`: where the values come from, for the history. */
export const TargetsInput = Targets.extend({
  note: z.string().max(100).nullish(),
});
/** A line of the history. No targets: they were cleared. */
export const TargetVersion = z.object({
  savedAt: z.iso.datetime(),
  note: z.string().max(100).nullable(),
  targets: Targets.nullable(),
});

type Entry = {
  id?: number;
  date?: string;
  slot?: MealType;
  position?: number;
  recipeId: number | null;
  ingredientId?: number | null;
  servings: number;
  eatenServings?: number | null;
  eatenAt?: string | null;
};
/** Per-serving nutrition by recipe id. */
type Recipes = Record<number, Macros>;

const zero = (): Macros => ({ kcal: 0, carbs: 0, protein: 0, fat: 0 });
const KEYS = ["kcal", "carbs", "protein", "fat"] as const;

function sum(
  entries: Entry[],
  recipes: Recipes,
  eaten: boolean,
  ingredients: Recipes,
) {
  const n = zero();
  for (const e of entries) {
    if (eaten && !e.eatenAt) continue;
    const r = e.ingredientId
      ? ingredients[e.ingredientId]
      : e.recipeId
        ? recipes[e.recipeId]
        : undefined;
    if (!r) continue;
    const servings = eaten ? (e.eatenServings ?? e.servings) : e.servings;
    for (const k of KEYS) n[k] += r[k] * servings;
  }
  return n;
}

/** The entries must all be of one day. `left` is negative when over the target. */
export function dayNutrition(
  entries: Entry[],
  recipes: Recipes,
  targets: Targets | null,
  ingredients: Recipes = {},
) {
  const planned = sum(entries, recipes, false, ingredients);
  const eaten = sum(entries, recipes, true, ingredients);
  const remaining = sum(
    entries.filter((entry) => !entry.eatenAt),
    recipes,
    false,
    ingredients,
  );
  return {
    target: targets?.kcal ?? null,
    planned,
    eaten,
    remaining,
    left: targets ? targets.kcal - eaten.kcal : null,
    macros: {
      carbs: { eaten: eaten.carbs, target: targets?.carbs ?? null },
      protein: { eaten: eaten.protein, target: targets?.protein ?? null },
      fat: { eaten: eaten.fat, target: targets?.fat ?? null },
    },
  };
}

// `now` is a local "YYYY-MM-DDTHH:MM" so the clock stays a parameter.
/** The meal of a time of day, `time` being "HH:MM". */
export const slotAt = (time: string): MealType =>
  time < "10:30"
    ? "breakfast"
    : time < "15:00"
      ? "lunch"
      : time < "18:00"
        ? "snack"
        : "dinner";

/** First unticked entry of today, from the slot matching the time on. */
export function nextMealId(entries: Entry[], now: string) {
  const from = MealType.options.indexOf(slotAt(now.slice(11, 16)));
  const rank = (e: Entry) => MealType.options.indexOf(e.slot as MealType);
  const next = entries
    .filter((e) => e.date === now.slice(0, 10) && !e.eatenAt && rank(e) >= from)
    .sort(
      (a, b) => rank(a) - rank(b) || (a.position ?? 0) - (b.position ?? 0),
    )[0];
  return next?.id ?? null;
}

/** Past days count eaten food. Current and future days also count uneaten planned portions. */
export function weekNutrition(
  entries: Entry[],
  recipes: Recipes,
  isoWeek: string,
  today: string,
  ingredients: Recipes = {},
) {
  const total = zero();
  const days = weekDays(isoWeek).map((date) => {
    const day = entries.filter((e) => e.date === date);
    const planned = sum(day, recipes, false, ingredients);
    const eaten = sum(day, recipes, true, ingredients);
    const remaining = sum(
      day.filter((entry) => !entry.eatenAt),
      recipes,
      false,
      ingredients,
    );
    const isPast = date < today;
    for (const k of KEYS) total[k] += eaten[k] + (isPast ? 0 : remaining[k]);
    return { date, planned, eaten, remaining, isPast };
  });
  return { days, total };
}
