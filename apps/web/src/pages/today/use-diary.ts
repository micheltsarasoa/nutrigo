import type { MealEntry, MealType } from "@nutrigo/shared";
import { useNumber } from "../../locale.tsx";
import { whose } from "../shared/dates.ts";
import {
  type Day,
  MEAL_NAMES,
  quantityOf,
  quantityText,
  sum,
} from "../shared/day.ts";
import { amountText, type Food, foodOf, isRecipe } from "../shared/foods.ts";
import type { DayBefore } from "./TodayPage.tsx";
import { type Change, useChanges } from "./use-changes.ts";

/** The request that logs a food. */
const logged = (
  food: Pick<Food, "ref">,
  amount: number,
  date: string,
  slot: MealType,
): Change => ({
  method: "POST",
  path: "/entries",
  body: {
    date,
    slot,
    logged: true,
    ...food.ref,
    ["recipeId" in food.ref ? "servings" : "quantity"]: amount,
  },
});

type Shown = { date: string; today: string; day: Day; before: DayBefore };

/** Everything the page can do to the day shown. Each action ends with a message and its Undo. */
export function useDiary(
  { date, today, day, before }: Shown,
  afterSave: (date: string) => void,
) {
  const number = useNumber();
  const { save, say, ...state } = useChanges(
    { date, entries: day.entries },
    afterSave,
  );

  const kcal = (entries: MealEntry[]) =>
    `${number(Math.round(sum(entries).kcal))} kcal`;
  const items = (entries: MealEntry[]) =>
    `${entries.length} item${entries.length > 1 ? "s" : ""}`;
  const named = (entry: MealEntry) =>
    `**${entry.recipeName}** ${quantityText(entry, quantityOf(entry), number)}`;

  const add = (food: Food, amount: number, slot: MealType) =>
    save(
      `Added **${food.name}** ${amountText(food, amount, number)} to ${MEAL_NAMES[slot]}${date > today ? " (planned)" : ""}`,
      "add",
      logged(food, amount, date, slot),
    );
  const eat = (entries: MealEntry[]) =>
    save(
      entries.length === 1
        ? `Marked ${named(entries[0]!)} as eaten · fridge updated`
        : `${MEAL_NAMES[entries[0]!.slot]} marked as eaten · ${kcal(entries)} · fridge updated`,
      "check",
      ...entries.map(({ id }): Change => ({
        method: "POST",
        id,
        path: "/eaten",
      })),
    );
  const uneat = (entry: MealEntry) =>
    save(`**${entry.recipeName}** is back to planned`, "undo", {
      method: "DELETE",
      id: entry.id,
      path: "/eaten",
    });
  const duplicate = (entry: MealEntry) =>
    save(
      `Duplicated ${named(entry)} in ${MEAL_NAMES[entry.slot]}`,
      "copy",
      logged(foodOf(entry), quantityOf(entry), date, entry.slot),
    );
  const move = (entry: MealEntry, slot: MealType) =>
    save(`Moved **${entry.recipeName}** to ${MEAL_NAMES[slot]}`, "move", {
      method: "PATCH",
      id: entry.id,
      body: { slot },
    });
  const remove = (entry: MealEntry) =>
    save(`Removed ${named(entry)} from ${MEAL_NAMES[entry.slot]}`, "trash", {
      method: "DELETE",
      id: entry.id,
    });
  function clear(slot: MealType) {
    const entries = day.entries.filter((e) => e.slot === slot);
    return save(
      `Cleared ${MEAL_NAMES[slot]} · ${items(entries)}`,
      "trash",
      ...entries.map(({ id }): Change => ({ method: "DELETE", id })),
    );
  }
  function copyDayBefore(slot: MealType) {
    const { entries } = before.meals.find((meal) => meal.slot === slot)!;
    return save(
      `Copied ${whose(before.date, today)} ${MEAL_NAMES[slot].toLowerCase()} · ${items(entries)}, ${kcal(entries)}`,
      "repeat",
      {
        method: "POST",
        path: "/copy-meal",
        body: { from: before.date, date, slot },
      },
    );
  }
  function update(
    entry: MealEntry,
    food: Food,
    amount: number,
    slot: MealType,
  ) {
    const changes: Change[] = [];
    // The eaten quantity and the planned one are two figures of an entry.
    if (amount !== quantityOf(entry))
      changes.push(
        entry.eatenAt
          ? {
              method: "POST",
              id: entry.id,
              path: "/eaten",
              body: { [isRecipe(food) ? "servings" : "quantity"]: amount },
            }
          : { method: "PATCH", id: entry.id, body: { servings: amount } },
      );
    if (slot !== entry.slot)
      changes.push({ method: "PATCH", id: entry.id, body: { slot } });
    if (!changes.length) {
      say("No changes to save", "check");
      return true;
    }
    return save(
      `Updated **${food.name}** ${amountText(food, amount, number)} in ${MEAL_NAMES[slot]}`,
      "edit",
      ...changes,
    );
  }
  return {
    ...state,
    add,
    eat,
    uneat,
    duplicate,
    move,
    remove,
    clear,
    copyDayBefore,
    update,
  };
}
