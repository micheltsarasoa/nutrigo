import type { Ingredient, MealEntry, MealType, Targets } from "@nutrigo/shared";
import {
  type Day,
  MEAL_NAMES,
  mealsToEat,
  percent,
  quantityText,
} from "../shared/day.ts";

export type Advice = {
  /** `**bold**` marks the figures that matter. */
  text: string;
  action?: { label: string } & (
    | { ingredientId: number; quantity: number }
    /** The new amount of a planned entry, 0 to remove it. */
    | { entry: MealEntry; servings: number }
  );
};

type Context = {
  date: string;
  today: string;
  /** Where a suggested food goes. */
  slot: MealType;
  /** The owner's own foods. */
  foods: Ingredient[];
  number: (n: number) => string;
};

type Macro = "protein" | "carbs" | "fat";

/** Which foods are ready to eat and rich in a macro. */
const RICH_IN: Record<Macro, (food: Ingredient) => boolean> = {
  protein: (food) => food.category === "dairy",
  carbs: (food) => food.category === "fruits",
  fat: (food) => food.fat100g > 30 && food.fat100g < 70, // nuts and cheese, not oil or cream
};

/** The advice line of the green card, with the prototype's rules. */
export function adviceFor(day: Day, goal: Targets, context: Context): Advice {
  const { date, today } = context;
  const whole = (n: number) => context.number(Math.round(n));
  const { eaten, planned } = day;

  if (date < today) {
    const reached = [
      goal.protein &&
        `Protein reached **${percent(eaten.protein, goal.protein)}**`,
      goal.carbs && `carbs ${percent(eaten.carbs, goal.carbs)}`,
      goal.fat && `fat ${percent(eaten.fat, goal.fat)}`,
    ].filter(Boolean);
    return {
      text:
        `Closed at **${whole(eaten.kcal)} kcal** (${percent(eaten.kcal, goal.kcal)} of goal).` +
        (reached.length ? ` ${capital(reached.join(", "))}.` : ""),
    };
  }
  if (date > today) {
    const protein = goal.protein
      ? `, protein ${whole(planned.protein)} of ${goal.protein} g`
      : "";
    return {
      text: `This day comes from your meal plan: **${whole(planned.kcal)} kcal**${protein}. You can mark meals eaten on the day.`,
    };
  }

  const over = eaten.kcal + planned.kcal - goal.kcal;
  return over > goal.kcal * 0.03
    ? eatLess(day, over, context)
    : fillGap(day, goal, context);
}

/** Over the goal: make the largest planned entry smaller. */
function eatLess(day: Day, over: number, { number }: Context): Advice {
  const whole = (n: number) => number(Math.round(n));
  const kcalOf = (e: MealEntry) => e.nutrition.kcal * e.servings;
  const [largest] = day.entries
    .filter((e) => !e.eatenAt)
    .sort((a, b) => kcalOf(b) - kcalOf(a));
  if (!largest)
    return {
      text: `**${whole(over)} kcal** over today. Nothing to fix now: tomorrow’s plan stays as it is.`,
    };

  const step = largest.ingredientId ? 10 : 0.5;
  const enough = largest.servings - over / largest.nutrition.kcal;
  const servings = Math.max(0, Math.floor(enough / step) * step);
  const saved = (largest.servings - servings) * largest.nutrition.kcal;
  const amount = quantityText(largest, servings, number);
  return {
    text: `${capital(mealsToEat(day))} as planned puts you **${whole(over)} kcal** over. ${largest.recipeName} ${quantityText(largest, largest.servings, number)} → **${amount}** saves ${whole(saved)} kcal.`,
    action: {
      label: servings ? `Use ${amount}` : "Remove it",
      entry: largest,
      servings,
    },
  };
}

/** Under the goal: name the macro that is short, and a food that brings it. */
function fillGap(
  day: Day,
  goal: Targets,
  { slot, foods, number }: Context,
): Advice {
  const whole = (n: number) => number(Math.round(n));
  const { eaten, planned } = day;
  const meals = mealsToEat(day);
  const after = meals ? `after ${meals}` : "today";

  const gaps = (["protein", "carbs", "fat"] as const).flatMap((macro) => {
    const wanted = goal[macro];
    if (!wanted) return [];
    const gap = wanted - eaten[macro] - planned[macro];
    return { macro, gap, share: gap / wanted };
  });
  const short =
    gaps.find(({ macro, gap }) => macro === "protein" && gap >= 10) ??
    gaps
      .filter(({ share }) => share > 0.08)
      .sort((a, b) => b.share - a.share)[0];
  if (!short)
    return {
      text: `Right on plan: ${after} you land within a few % of every goal. **Nothing to add.**`,
    };

  const { macro, gap } = short;
  const room = goal.kcal - eaten.kcal - planned.kcal;
  if (room < 60)
    return {
      text: `Calories land on target ${after}. ${capital(macro)} ${macro === "carbs" ? "end" : "ends"} **${whole(gap)} g** under goal: fine for one day, nothing to add.`,
    };

  const open = `**${whole(gap)} g ${macro}** still open ${after}`;
  const per100 = (food: Ingredient) => food[`${macro}100g`];
  // The most of the macro for the fewest kcal.
  const [food] = foods
    .filter((food) => RICH_IN[macro](food) && per100(food) > 0)
    .sort((a, b) => per100(b) / b.kcal100g - per100(a) / a.kcal100g);
  if (!food) return { text: `${open}, with ${whole(room)} kcal of room.` };

  // Steps of 10 g, from 30 to 250 g, at most 60 kcal over the room left.
  const enough = Math.ceil((gap / per100(food)) * 10) * 10;
  const fits = Math.floor(((room + 60) / food.kcal100g) * 10) * 10;
  const quantity = Math.max(30, Math.min(enough, fits, 250));
  const brings = (per100(food) * quantity) / 100;
  const kcal = whole((food.kcal100g * quantity) / 100);
  return {
    text:
      brings >= gap * 0.8
        ? `${open}. ${food.name} ${quantity} g would close it for ${kcal} kcal.`
        : `${open}, with ${whole(room)} kcal of room. ${food.name} ${quantity} g fits: +${whole(brings)} g for ${kcal} kcal.`,
    action: {
      label: `Add to ${MEAL_NAMES[slot]}`,
      ingredientId: food.id,
      quantity,
    },
  };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
