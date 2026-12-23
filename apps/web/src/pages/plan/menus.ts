import { type MealEntry, MealType } from "@nutrigo/shared";
import {
  addDays,
  fullDate,
  longWeekday,
  shortDate,
  weekday,
} from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import type { Menu, MenuItem } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import type { Planner } from "./use-planner.ts";
import type { WeekDay } from "../shared/week.ts";

const MEAL_DOT: Record<MealType, string> = {
  breakfast: "var(--kcal)",
  lunch: "var(--carbs)",
  snack: "var(--fat)",
  dinner: "var(--protein)",
};

export type MenuContext = {
  week: WeekDay[];
  today: string;
  number: (n: number) => string;
  planner: Planner;
  canPlan: (entry: MealEntry) => boolean;
  onEdit: (entry: MealEntry) => void;
  onDelete: (entry: MealEntry) => void;
  onAdd: (date: string) => void;
  /** Undefined when the day has no gap to fill, or suggestions are shown already. */
  fillDay: (date: string) => (() => void) | undefined;
};

/** The seven days to choose from. */
const dayItems = (
  { week, today, number }: MenuContext,
  choose: (date: string) => Pick<MenuItem, "run"> | Pick<MenuItem, "menu">,
  except?: string,
) =>
  week.map(({ date, total }) => ({
    label: `${longWeekday(date)} ${Number(date.slice(-2))}${date === today ? " · today" : ""}`,
    icon: "calendar",
    hint: total.kcal ? `${number(Math.round(total.kcal))} kcal` : "empty",
    disabled: date === except,
    ...choose(date),
  })) as MenuItem[];

const nextWeek = (date: string, run: (date: string) => void): MenuItem => ({
  label: "Same day next week",
  icon: "next",
  hint: shortDate(addDays(date, 7)),
  apart: true,
  run: () => run(addDays(date, 7)),
});

/** The menu of a planned meal. */
export function cardMenu(entry: MealEntry, context: MenuContext): Menu {
  const { today, planner, canPlan, onEdit, onDelete } = context;
  const { date, slot } = entry;
  const duplicate = (to: string) => planner.copy(entry, { date: to, slot });
  const future = date > today;
  return {
    title: entry.recipeName,
    items: [
      { label: "Edit…", icon: "edit", hint: "Enter", run: () => onEdit(entry) },
      {
        label: "Duplicate to…",
        icon: "copy",
        disabled: !canPlan(entry),
        menu: () => ({
          title: `Duplicate to · ${MEAL_NAMES[slot]}`,
          items: [
            ...dayItems(context, (to) => ({ run: () => void duplicate(to) })),
            nextWeek(date, duplicate),
          ],
        }),
      },
      {
        label: "Move to…",
        icon: "move",
        menu: () => ({
          title: "Move to which day?",
          items: dayItems(context, (to) => ({
            menu: () => ({
              title: `Move to ${shortDate(to)}`,
              items: MealType.options.map((meal) => ({
                label: MEAL_NAMES[meal],
                dot: MEAL_DOT[meal],
                disabled: to === date && meal === slot,
                run: () => void planner.move(entry, { date: to, slot: meal }),
              })),
            }),
          })),
        }),
      },
      {
        label: "Cook once, eat twice",
        icon: "pot",
        hint: `${weekday(addDays(date, 1))} lunch`,
        disabled: !entry.recipeId || !canPlan(entry),
        run: () => void planner.cookOnce(entry),
      },
      {
        label: entry.eatenAt ? "Mark as planned" : "Mark as eaten",
        icon: entry.eatenAt ? "undo" : "check",
        hint: future ? "future" : undefined,
        disabled: future,
        run: () => void planner.setEaten(entry, !entry.eatenAt),
      },
      {
        label: "Delete",
        icon: "trash",
        hint: "Del",
        danger: true,
        run: () => onDelete(entry),
      },
    ],
  };
}

/** The menu of a day. */
export function dayMenu(day: WeekDay, context: MenuContext): Menu {
  const { today, planner, onAdd, fillDay } = context;
  const { date, entries, meals } = day;
  const duplicate = (to: string) => void planner.copyDay(date, to);
  const future = date > today;
  const planned = entries.filter((entry) => !entry.eatenAt).length;
  const empty = meals.filter((meal) => !meal.entries.length).length;
  const fill = fillDay(date);
  return {
    title: fullDate(date),
    items: [
      {
        label: `Add a meal to ${longWeekday(date)}`,
        icon: "add",
        run: () => onAdd(date),
      },
      {
        label: "Duplicate day to…",
        icon: "copy",
        hint: entries.length ? plural(entries.length, "item") : undefined,
        disabled: !entries.length,
        menu: () => ({
          title: `Duplicate ${shortDate(date)} to`,
          items: [
            ...dayItems(context, (to) => ({ run: () => duplicate(to) }), date),
            nextWeek(date, duplicate),
          ],
        }),
      },
      {
        label: "Fill this day’s gaps",
        icon: "spark",
        hint: empty ? `${empty} empty` : undefined,
        disabled: !fill,
        run: () => fill?.(),
      },
      {
        label: "Mark day eaten",
        icon: "check",
        hint: future ? "not yet" : planned ? `${planned} planned` : "done",
        disabled: future || !planned,
        run: () => void planner.eatDay(date),
      },
      {
        label: "Clear day",
        icon: "trash",
        danger: true,
        disabled: !entries.length,
        run: () => void planner.clearDay(date),
      },
    ],
  };
}
