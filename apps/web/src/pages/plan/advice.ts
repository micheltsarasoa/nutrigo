import type { MealEntry, SuggestedMeal, Targets } from "@nutrigo/shared";
import { longWeekday, weekday } from "../shared/dates.ts";
import { MEAL_NAMES, sum } from "../shared/day.ts";
import {
  type DayStatus,
  dayStatus,
  summaryOf,
  type WeekDay,
} from "../shared/week.ts";

type Context = {
  today: string;
  /** A meal for each empty slot from today on. */
  gaps: SuggestedMeal[];
  weekNumber: number;
  number: (n: number) => string;
};

/** The line of the green card: the first rule that applies wins. `**bold**` marks what matters. */
export function weekAdvice(week: WeekDay[], goal: Targets, context: Context) {
  const { today, gaps, weekNumber, number } = context;
  const { average, onTarget } = summaryOf(week, goal.kcal);
  const isPast = week.at(-1)!.date < today;
  const daysThat = (status: DayStatus) =>
    week.filter((day) => dayStatus(day.total.kcal, goal.kcal) === status);
  const under = daysThat("under");
  const over = daysThat("over");

  if (!average)
    return isPast
      ? "Nothing was logged this week."
      : `**Week ${weekNumber} is empty.** Copy a week, or let Fill gaps draft every meal around your targets.`;

  if (gaps.length) {
    const first = gaps[0]!.date;
    const from = first === today ? "today" : longWeekday(first);
    const days = [...new Set(gaps.map((gap) => weekday(gap.date)))];
    const slots = gaps.length === 1 ? "slot" : "slots";
    const them = gaps.length === 1 ? "it" : "them";
    const those = days.length === 1 ? "that day" : "those days";
    return `**${gaps.length} empty ${slots}** from ${from} on (${days.join(", ")}). Fill ${them} to bring ${those} into the target zone.`;
  }

  const tooFull = over.find((day) => day.date >= today);
  if (tooFull)
    return `**${longWeekday(tooFull.date)} is ${number(Math.round(tooFull.total.kcal - goal.kcal))} kcal over.** Lower a serving or move a dish to a lighter day.`;

  if (goal.protein && average.protein < goal.protein * 0.9) {
    const figures = `**${number(Math.round(average.protein))} g** a day, ${number(Math.round(goal.protein - average.protein))} g under goal.`;
    return isPast
      ? `Protein averaged ${figures}`
      : `Protein averages ${figures} Try the high-protein filter in the drawer.`;
  }

  if (!under.length && !over.length)
    return "**Balanced week.** Every planned day sits in the target zone.";
  if (over.length && !isPast && !under.some((day) => day.date >= today))
    return `**Balanced plan ahead.** ${longWeekday(over[0]!.date)} went over, the days left are on track.`;

  const list = (label: string, days: WeekDay[]) =>
    days.length
      ? ` ${label}: ${days.map((day) => weekday(day.date)).join(", ")}.`
      : "";
  return `**${onTarget} of 7 days on target.**${list("Under", under)}${list("Over", over)}`;
}

/** The tip of a day's card. */
export function dayAdvice(
  day: WeekDay,
  goal: Targets,
  { today, gaps, number }: Omit<Context, "weekNumber">,
) {
  const { date, entries, meals, total } = day;
  const isPast = date < today;
  const kcal = (n: number) => `${number(Math.round(n))} kcal`;
  const missing =
    goal.protein && total.protein < goal.protein * 0.85
      ? `protein is ${number(Math.round(goal.protein - total.protein))} g short`
      : null;
  switch (dayStatus(total.kcal, goal.kcal)) {
    case "empty":
      return isPast
        ? "Nothing logged on this day."
        : "Nothing planned. Drag recipes here or use Fill gaps.";
    case "over": {
      const kcalOf = (entry: MealEntry) => sum([entry]).kcal;
      const biggest = entries.toSorted((a, b) => kcalOf(b) - kcalOf(a))[0]!;
      const over = `${kcal(total.kcal - goal.kcal)} over.`;
      return isPast
        ? `${over} The biggest item was ${biggest.recipeName} (${kcal(kcalOf(biggest))}).`
        : `${over} Halving ${biggest.recipeName} brings it to ${kcal(total.kcal - kcalOf(biggest) / 2)}.`;
    }
    case "under": {
      const left = kcal(goal.kcal - total.kcal);
      const empty = meals
        .filter((meal) => !meal.entries.length)
        .map((meal) => MEAL_NAMES[meal.slot].toLowerCase());
      if (isPast || !empty.length)
        return `${left} under goal${missing ? `, and ${missing}` : ""}.`;
      const gap = gaps.find((meal) => meal.date === date);
      return `${left} left with ${new Intl.ListFormat("en").format(empty)} empty.${gap ? ` Fill gaps would add ${gap.name}.` : ""}`;
    }
    case "on":
      return missing
        ? `On target, but ${missing}.`
        : "On target with balanced macros.";
  }
}
