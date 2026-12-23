import {
  MealType,
  type Macros,
  type MealEntry,
  type Targets,
} from "@nutrigo/shared";

const KEYS = ["kcal", "carbs", "protein", "fat"] as const;

export const MEAL_NAMES: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snack: "Snacks",
  dinner: "Dinner",
};

/** What was eaten, or what is planned. In grams for an ingredient, in servings for a recipe. */
export const quantityOf = (entry: MealEntry) =>
  entry.eatenAt ? (entry.eatenServings ?? entry.servings) : entry.servings;

/** "150 g" or "1.5 serv." */
export const quantityText = (
  { ingredientId }: MealEntry,
  amount: number,
  number: (n: number) => string,
) => (ingredientId ? `${number(amount)} g` : `${amount} serv.`);

export function sum(entries: MealEntry[]): Macros {
  const total = { kcal: 0, carbs: 0, protein: 0, fat: 0 };
  for (const entry of entries)
    for (const key of KEYS)
      total[key] += entry.nutrition[key] * quantityOf(entry);
  return total;
}

const totals = (entries: MealEntry[]) => ({
  entries,
  eaten: sum(entries.filter((e) => e.eatenAt)),
  planned: sum(entries.filter((e) => !e.eatenAt)),
});

/** Totals of one day. `planned` is only what is not eaten yet. */
export const dayOf = (entries: MealEntry[]) => ({
  ...totals(entries),
  meals: MealType.options.map((slot) => ({
    slot,
    ...totals(entries.filter((e) => e.slot === slot)),
  })),
});
export type Day = ReturnType<typeof dayOf>;
export type Meal = Day["meals"][number];

/** The meals with something left to eat: "snacks and dinner". */
export const mealsToEat = ({ meals }: Day) =>
  new Intl.ListFormat("en").format(
    meals
      .filter((meal) => meal.planned.kcal > 0)
      .map((meal) => MEAL_NAMES[meal.slot].toLowerCase()),
  );

export const percent = (value: number, goal: number) =>
  `${Math.round((value / goal) * 100)}%`;

/** The sentence at the top of the green card. Dates compare as text: "2026-10-23". */
export function headline(
  day: Day,
  date: string,
  today: string,
  targets: Targets | null,
  number: (n: number) => string,
) {
  const { eaten, planned } = day;
  const kcal = (n: number) => `${number(Math.round(n))} kcal`;
  if (!targets)
    return date > today
      ? `${kcal(planned.kcal)} planned`
      : `${kcal(eaten.kcal)} eaten${date === today ? " so far" : ""}`;

  const goal = targets.kcal;
  const over = eaten.kcal - goal;
  if (date > today)
    return `Planned: ${kcal(planned.kcal)}, ${percent(planned.kcal, goal)} of your goal`;
  if (date < today)
    return over > 0
      ? `Closed ${kcal(over)} over goal`
      : `Closed at ${kcal(eaten.kcal)}, ${percent(eaten.kcal, goal)} of goal`;
  if (over > 0) return `${kcal(over)} over your goal`;
  if (planned.kcal > 0)
    return `On pace for ${kcal(eaten.kcal + planned.kcal)} with ${mealsToEat(day)} as planned`;
  if (eaten.kcal === 0) return "Nothing logged yet today";
  return `${percent(eaten.kcal, goal)} of today’s goal so far`;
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
