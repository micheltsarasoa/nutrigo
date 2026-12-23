import {
  isoWeekOf,
  type MealEntry,
  type Plan,
  type PlanChange,
  PlanChanged,
  type SuggestedMeal,
  weekDays,
} from "@nutrigo/shared";
import { useState } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import {
  addDays,
  dayName,
  shortDate,
  weekday,
  weekNumberOf,
} from "../shared/dates.ts";
import { MEAL_NAMES, quantityOf, sum } from "../shared/day.ts";
import { amountText, type Food, foodOf } from "../shared/foods.ts";
import { plural } from "../shared/plural.ts";
import { useToasts } from "../shared/use-toasts.ts";
import {
  copyOf,
  eatenOn,
  placed,
  type Row,
  type Spot,
  undoOf,
  updated,
} from "./changes.ts";

type Context = {
  isoWeek: string;
  today: string;
  /** Every week read so far. */
  plans: ReadonlyMap<string, Plan>;
  /** False for an archived recipe, which can't be planned again. */
  canPlan: (entry: MealEntry) => boolean;
  /** Reads the plan again, and shows this week. */
  onSaved: (isoWeek: string) => void;
};

export const entriesOf = (plan: Plan | undefined) =>
  plan?.days.flatMap((day) => Object.values(day.slots).flat()) ?? [];

/** Everything the page can do to the plan. Each action ends with a message and its Undo. */
export function usePlanner({
  isoWeek,
  today,
  plans,
  canPlan,
  onSaved,
}: Context) {
  const number = useNumber();
  const { say, toasts, closeToast } = useToasts();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** What the last change touched, for its animation. */
  const [touched, setTouched] = useState<ReadonlySet<number>>(new Set());

  const known = [...plans.values()].flatMap(entriesOf);
  const clock = () => ({ today, now: new Date().toISOString() });
  const on = (date: string) => known.filter((entry) => entry.date === date);
  const mealAt = ({ date, slot }: Spot) =>
    on(date).filter((entry) => entry.slot === slot);
  /** "Fri lunch", with the date when it is another week. */
  const spotName = ({ date, slot }: Spot) =>
    `${isoWeekOf(date) === isoWeek ? weekday(date) : shortDate(date)} ${MEAL_NAMES[slot].toLowerCase()}`;
  const kcalOf = (entries: MealEntry[]) =>
    `${number(Math.round(sum(entries).kcal))} kcal`;

  /** Gives the ids of what it added, or null when the API refuses. */
  async function send(change: PlanChange, shownWeek: string) {
    setSaving(true);
    setProblem(null);
    try {
      const res = await fetch("/api/plans/changes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!res.ok) throw new Error();
      const { added } = PlanChanged.parse(await res.json());
      setTouched(new Set([...added, ...change.put.flatMap((e) => e.id ?? [])]));
      onSaved(shownWeek);
      return added;
    } catch {
      setProblem(
        "Couldn’t save the change. Check the connection and try again.",
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function save(
    text: string,
    icon: IconName,
    { put = [], remove = [] }: Partial<PlanChange>,
    shownWeek = isoWeek,
  ) {
    if (saving) return false;
    const change = { put, remove };
    const added = await send(change, shownWeek);
    if (!added) return false;
    const back = undoOf(change, added, known);
    say(text, icon, async () => {
      if (await send(back, isoWeek)) say("Undone", "undo");
    });
    return true;
  }

  function add(
    food: Food,
    amount: number,
    spot: Spot,
    beforeId?: number | null,
  ) {
    const row: Row = {
      ...spot,
      recipeId: null,
      ingredientId: null,
      ...food.ref,
      servings: amount,
      ...(spot.date < today && {
        eatenAt: clock().now,
        eatenServings: amount,
      }),
    };
    return save(`Added **${food.name}** to ${spotName(spot)}`, "add", {
      put: beforeId ? placed(mealAt(spot), row, beforeId) : [row],
    });
  }

  function move(entry: MealEntry, spot: Spot, beforeId: number | null = null) {
    const put = placed(
      mealAt(spot),
      { ...entry, ...spot, ...eatenOn(spot.date, entry, clock()) },
      beforeId,
    );
    if (!put.length) return;
    const same = entry.date === spot.date && entry.slot === spot.slot;
    return save(
      same
        ? `Reordered **${entry.recipeName}**`
        : `Moved **${entry.recipeName}** to ${spotName(spot)}`,
      "move",
      { put },
    );
  }

  function copy(entry: MealEntry, spot: Spot, beforeId: number | null = null) {
    const row = copyOf(entry, spot, clock());
    return save(`Copied **${entry.recipeName}** to ${spotName(spot)}`, "copy", {
      put: beforeId ? placed(mealAt(spot), row, beforeId) : [row],
    });
  }

  /** The same dish for the next day's lunch. */
  function cookOnce(entry: MealEntry) {
    const spot: Spot = { date: addDays(entry.date, 1), slot: "lunch" };
    return save(
      `Cook once, eat twice: **${entry.recipeName}** leftovers on ${spotName(spot)}`,
      "pot",
      { put: [copyOf(entry, spot, clock())] },
    );
  }

  function update(entry: MealEntry, food: Food, amount: number, spot: Spot) {
    const swapped = food.key !== foodOf(entry).key;
    const moved = entry.date !== spot.date || entry.slot !== spot.slot;
    if (!swapped && !moved && amount === quantityOf(entry)) {
      say("No changes to save", "check");
      return true;
    }
    const next = updated(entry, food.ref, amount);
    const what = swapped
      ? `Swapped **${entry.recipeName}** for **${food.name}**`
      : moved
        ? `Moved **${food.name}** to ${spotName(spot)}`
        : `Updated **${food.name}**`;
    return save(`${what} · ${amountText(food, amount, number)}`, "edit", {
      put: [
        moved
          ? {
              ...next,
              ...spot,
              ...eatenOn(spot.date, next, clock()),
              position: undefined, // last in its new meal
            }
          : next,
      ],
    });
  }

  const remove = (entry: MealEntry) =>
    save(`Removed **${entry.recipeName}** from ${spotName(entry)}`, "trash", {
      remove: [entry.id],
    });

  const setEaten = (entry: MealEntry, eaten: boolean) =>
    save(
      eaten
        ? `Marked **${entry.recipeName}** as eaten · fridge updated`
        : `**${entry.recipeName}** is back to planned`,
      eaten ? "check" : "undo",
      { put: [withEaten(entry, eaten)] },
    );
  const withEaten = (entry: MealEntry, eaten: boolean): Row => ({
    ...entry,
    eatenAt: eaten ? clock().now : null,
    eatenServings: eaten ? entry.servings : null,
  });

  function eatDay(date: string) {
    const planned = on(date).filter((entry) => !entry.eatenAt);
    return save(
      `${dayName(date, today)} marked as eaten · ${plural(planned.length, "item")}, ${kcalOf(planned)} · fridge updated`,
      "check",
      { put: planned.map((entry) => withEaten(entry, true)) },
    );
  }

  const clearDay = (date: string) =>
    save(
      `Cleared ${shortDate(date)} · ${plural(on(date).length, "item")}`,
      "trash",
      { remove: on(date).map((entry) => entry.id) },
    );

  const copiesTo = (entries: MealEntry[], days: number) =>
    entries
      .filter(canPlan)
      .map((entry) =>
        copyOf(
          entry,
          { date: addDays(entry.date, days), slot: entry.slot },
          clock(),
        ),
      );
  const daysBetween = (from: string, to: string) =>
    (Date.parse(to) - Date.parse(from)) / 86_400_000;

  function copyDay(from: string, to: string) {
    const put = copiesTo(on(from), daysBetween(from, to));
    return save(
      `Duplicated ${shortDate(from)} to ${shortDate(to)} · ${plural(put.length, "item")}`,
      "copy",
      { put },
      isoWeekOf(to),
    );
  }

  const here = entriesOf(plans.get(isoWeek));
  /** Eaten meals stay. */
  function clearWeek() {
    const planned = here.filter((entry) => !entry.eatenAt);
    return save(
      `Cleared Week ${weekNumberOf(isoWeek)} · ${plural(planned.length, "planned meal")}`,
      "trash",
      { remove: planned.map((entry) => entry.id) },
    );
  }

  function copyWeek(from: string, replace: boolean) {
    const put = copiesTo(
      entriesOf(plans.get(from)),
      daysBetween(weekDays(from)[0]!, weekDays(isoWeek)[0]!),
    );
    const how = !here.length ? "" : replace ? ", replaced" : ", merged";
    return save(
      `Copied Week ${weekNumberOf(from)} into Week ${weekNumberOf(isoWeek)} · ${plural(put.length, "meal")}${how}`,
      "copy",
      { put, remove: replace ? here.map((entry) => entry.id) : [] },
    );
  }

  function accept(meals: SuggestedMeal[]) {
    const kcal = meals.reduce((total, meal) => total + meal.kcal, 0);
    return save(
      meals.length === 1
        ? `Added **${meals[0]!.name}** to ${spotName(meals[0]!)}`
        : `Added ${plural(meals.length, "suggestion")} · +${number(Math.round(kcal))} kcal`,
      "spark",
      {
        put: meals.map(({ date, slot, recipeId, servings }) => ({
          date,
          slot,
          recipeId,
          servings,
        })),
      },
    );
  }

  return {
    saving,
    problem,
    clearProblem: () => setProblem(null),
    touched,
    toasts,
    say,
    closeToast,
    add,
    move,
    copy,
    cookOnce,
    update,
    remove,
    setEaten,
    eatDay,
    clearDay,
    copyDay,
    clearWeek,
    copyWeek,
    accept,
  };
}
export type Planner = ReturnType<typeof usePlanner>;
