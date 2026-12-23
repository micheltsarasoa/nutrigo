import {
  isoWeekOf,
  type Plan,
  type RecipeSummary,
  type Targets,
  weekDays,
} from "@nutrigo/shared";
import { useState } from "react";
import { useNumber } from "../../locale.tsx";
import {
  shortDate,
  weekday,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { DayPick, Landing } from "../shared/DayPick.tsx";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { DishThumb } from "../shared/DishThumb.tsx";
import { MealPick, Quantity } from "../shared/FoodForm.tsx";
import { foodsOf, isValid, times } from "../shared/foods.ts";
import { plural } from "../shared/plural.ts";
import { Preview } from "../shared/Preview.tsx";
import { TARGET_ZONE, weekOf } from "../shared/week.ts";
import type { Spot } from "./api.ts";
import styles from "./Dialogs.module.css";
import { useGrams } from "../shared/use-grams.ts";

type Props = {
  recipe: RecipeSummary;
  today: string;
  thisWeek: Plan;
  /** Null while it loads. */
  nextWeek: Plan | null;
  targets: Targets | null;
  saving: boolean;
  problem: string | null;
  onAdd: (spot: Spot, servings: number) => void;
  onClose: () => void;
};

/** `#plan-dialog` of the prototype: a day, a meal, the servings, and what they do to the day. */
export function AddToPlan({
  recipe,
  today,
  thisWeek,
  nextWeek,
  targets,
  saving,
  problem,
  onAdd,
  onClose,
}: Props) {
  const number = useNumber();
  const grams = useGrams();
  const [food] = foodsOf([], [recipe], []).foods;
  const { nutrition } = food!;
  const [{ date, slot }, setSpot] = useState(() =>
    firstEmpty(recipe, thisWeek, today),
  );
  const [isNext, setNext] = useState(false);
  const [amount, setAmount] = useState("1");

  const week = weekOf((isNext && nextWeek) || thisWeek);
  const day = week.find((day) => day.date === date)!;
  const taken = day.meals.find((meal) => meal.slot === slot)!.entries.length;
  const ready = isValid(food!, Number(amount));
  const added = times(nutrition, ready ? Number(amount) : 0);
  const before = day.total;
  const kcal = before.kcal + added.kcal;

  function showWeek(next: boolean) {
    setNext(next);
    const days = weekDays(
      isoWeekOf((next ? nextWeek! : thisWeek).days[0]!.date),
    );
    setSpot({ date: next ? days[0]! : today, slot });
  }
  return (
    <Dialog
      className={`${form.isSm} ${styles.isPlan}`}
      icon="calendar"
      title="Add to plan"
      sub={`Week ${weekNumberOf(isoWeekOf(date))} · ${weekRange(week.map((day) => day.date))}`}
      action={{
        label: `Add to ${isNext ? shortDate(date) : weekday(date)} ${MEAL_NAMES[slot].toLowerCase()}`,
        disabled: !ready || saving,
      }}
      problem={problem}
      onSubmit={() => onAdd({ date, slot }, Number(amount))}
      onClose={onClose}
    >
      <div className={`${form.dlgPad} ${styles.plpad}`}>
        <div className={styles.plhead}>
          <DishThumb food={food!} size="lg" meal={slot} />
          <div>
            <h3>{recipe.name}</h3>
            <p>
              {number(Math.round(nutrition.kcal))} kcal per serving · carbs{" "}
              {grams(nutrition.carbs)} g · protein {grams(nutrition.protein)} g
              · fat {grams(nutrition.fat)} g
            </p>
          </div>
        </div>
        <DayPick
          head={
            <div className={styles.dlgRow}>
              <span className={form.lbl} aria-hidden="true">
                Day
              </span>
              <div className={form.seg} role="group" aria-label="Week">
                {[false, true].map((next) => (
                  <button
                    key={String(next)}
                    type="button"
                    aria-pressed={isNext === next}
                    disabled={next && !nextWeek}
                    onClick={() => showWeek(next)}
                  >
                    {next ? "Next week" : "This week"}
                  </button>
                ))}
              </div>
            </div>
          }
          week={week}
          kcalOf={(day) => day.total.kcal}
          goal={targets?.kcal}
          today={today}
          date={date}
          onDate={(date) => setSpot({ date, slot })}
        />
        <div className={styles.plgrid}>
          <MealPick slot={slot} onSlot={(slot) => setSpot({ date, slot })} />
          <Quantity
            legend="Servings"
            food={food!}
            amount={amount}
            onAmount={setAmount}
          />
        </div>
        <Preview
          before={before}
          added={added}
          shown={{
            kcal,
            carbs: before.carbs + added.carbs,
            protein: before.protein + added.protein,
            fat: before.fat + added.fat,
          }}
          unit={`kcal on ${shortDate(date)}`}
          targets={targets}
          limit={TARGET_ZONE.to}
        >
          {ready ? (
            <>
              Adds <b>{number(Math.round(added.kcal))} kcal</b> ·{" "}
              {grams(added.protein)} g protein.{" "}
              {targets && (
                <Landing date={date} kcal={kcal} goal={targets.kcal} />
              )}
              {taken > 0 &&
                ` ${MEAL_NAMES[slot]} already has ${plural(taken, "item")}; this joins them.`}
            </>
          ) : (
            "Set a valid number of servings to see the day."
          )}
        </Preview>
      </div>
    </Dialog>
  );
}

/** From today on, the first empty meal that suits the recipe. */
function firstEmpty(
  { mealTypes }: RecipeSummary,
  plan: Plan,
  today: string,
): Spot {
  for (const { date, slots } of plan.days)
    for (const slot of mealTypes)
      if (date >= today && !slots[slot].length) return { date, slot };
  return { date: today, slot: mealTypes[0]! };
}
