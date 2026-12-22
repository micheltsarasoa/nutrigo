import type { MealEntry, MealType, PlanChange } from "@nutrigo/shared";
import type { Food } from "../shared/foods.ts";
import { quantityOf } from "../shared/day.ts";

// Every action on the plan is a list of entries to put and of ids to remove (PlanChange).

export type Row = PlanChange["put"][number];
export type Spot = { date: string; slot: MealType };
type Clock = { today: string; now: string };

/** A past day is eaten and a day to come is planned. Today, an entry stays as it is. */
export function eatenOn(date: string, entry: MealEntry, clock: Clock) {
  const { today, now } = clock;
  const eaten = date < today || (date === today && entry.eatenAt);
  return eaten
    ? { eatenAt: entry.eatenAt ?? now, eatenServings: quantityOf(entry) }
    : { eatenAt: null, eatenServings: null };
}

/** The same food in another spot. */
export const copyOf = (entry: MealEntry, spot: Spot, clock: Clock): Row => ({
  ...spot,
  recipeId: entry.recipeId,
  ingredientId: entry.ingredientId,
  servings: quantityOf(entry),
  // A copy for today isn't eaten yet, even when the original is.
  ...eatenOn(
    spot.date,
    { ...entry, eatenAt: null, servings: quantityOf(entry) },
    clock,
  ),
});

/** Puts `row` in its meal, before an entry or last, and gives the rows whose place changes. */
export function placed(
  meal: MealEntry[],
  row: Row,
  beforeId: number | null,
): Row[] {
  const others: Row[] = meal.filter((entry) => entry.id !== row.id);
  const at = others.findIndex((entry) => entry.id === beforeId);
  const old = meal.find((entry) => entry.id === row.id);
  return others
    .toSpliced(at < 0 ? others.length : at, 0, row)
    .map((entry, position) => ({ ...entry, position }))
    .filter(({ id, position }) =>
      id === row.id
        ? position !== old?.position
        : position !== others.find((entry) => entry.id === id)!.position,
    );
}

/** Another quantity or another food. The eaten quantity and the planned one are two figures. */
export function updated(
  entry: MealEntry,
  ref: Food["ref"],
  amount: number,
): MealEntry {
  const recipeId = "recipeId" in ref ? ref.recipeId : null;
  const ingredientId = "ingredientId" in ref ? ref.ingredientId : null;
  const sameFood =
    recipeId === entry.recipeId &&
    ingredientId === (entry.ingredientId ?? null);
  return {
    ...entry,
    recipeId,
    ingredientId,
    servings: sameFood && entry.eatenAt ? entry.servings : amount,
    eatenServings: entry.eatenAt ? amount : null,
  };
}

/** The change that puts everything back. `added`: the ids the API gave. */
export function undoOf(
  { put, remove }: PlanChange,
  added: number[],
  known: MealEntry[],
): PlanChange {
  const touched = new Set([...remove, ...put.map((row) => row.id)]);
  return {
    put: known.filter((entry) => touched.has(entry.id)),
    remove: added,
  };
}
