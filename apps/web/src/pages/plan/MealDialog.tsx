import type { MealEntry, MealType, Targets } from "@nutrigo/shared";
import { useEffect, useRef, useState } from "react";
import { useNumber } from "../../locale.tsx";
import { longWeekday, shortDate, weekday } from "../shared/dates.ts";
import { MEAL_NAMES, sum } from "../shared/day.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import {
  DeleteButton,
  FoodHead,
  MealPick,
  NothingPicked,
  Quantity,
} from "../shared/FoodForm.tsx";
import { FoodPicker } from "../shared/FoodPicker.tsx";
import { type Food, isRecipe, isValid, times } from "../shared/foods.ts";
import { Preview } from "../shared/Preview.tsx";
import type { Spot } from "./changes.ts";
import styles from "./Dialogs.module.css";
import { DishThumb } from "./DishThumb.tsx";
import { dayStatus, TARGET_ZONE, type WeekDay } from "./week.ts";

/** What the dialog opens with. With `entry`, it edits it. */
export type MealDraft = {
  date: string;
  /** Undefined: the first empty meal of the day, until a recipe is picked. */
  slot?: MealType;
  food?: Food;
  amount?: number;
  entry?: MealEntry;
};

type Props = {
  draft: MealDraft;
  week: WeekDay[];
  today: string;
  /** "Week 43 · 19–25 Oct 2026" */
  weekName: string;
  foods: Food[];
  targets: Targets | null;
  saving: boolean;
  problem: string | null;
  onSave: (food: Food, amount: number, spot: Spot) => void;
  onRemove: (entry: MealEntry) => void;
  onClose: () => void;
};

/** `#entry-dialog` of the prototype: pick a food, its quantity, its day and its meal. */
export function MealDialog({
  draft,
  week,
  today,
  weekName,
  foods,
  targets,
  saving,
  problem,
  onSave,
  onRemove,
  onClose,
}: Props) {
  const { entry } = draft;
  const number = useNumber();
  const quantity = useRef<HTMLInputElement>(null);
  const emptyOn = (date: string) =>
    (week.find((day) => day.date === date)?.meals ?? [])
      .filter((meal) => !meal.entries.length)
      .map((meal) => meal.slot);
  /** The first empty meal of the day that suits the food. */
  const slotFor = (date: string, { meals = [] }: Partial<Food> = {}) =>
    emptyOn(date).find((slot) => meals.includes(slot)) ?? meals[0];

  const [food, setFood] = useState(draft.food);
  const [amount, setAmount] = useState(
    String(draft.amount ?? draft.food?.usual ?? ""),
  );
  const [date, setDate] = useState(draft.date);
  const [slot, setSlot] = useState(
    draft.slot ??
      slotFor(draft.date, draft.food) ??
      emptyOn(draft.date)[0] ??
      "dinner",
  );
  const [slotChosen, setSlotChosen] = useState(draft.slot !== undefined);
  const [removing, setRemoving] = useState(false);
  function focusQuantity() {
    quantity.current?.focus();
    quantity.current?.select();
  }
  // A picked food: its quantity is next.
  useEffect(focusQuantity, [food]);

  const ready = food && isValid(food, Number(amount));
  function pick(next: Food) {
    // Swapping a recipe for another one keeps the servings.
    const keeps = entry && food && isRecipe(food) === isRecipe(next);
    if (next.key !== food?.key && !keeps) setAmount(String(next.usual));
    if (!slotChosen && !next.meals?.includes(slot))
      setSlot(slotFor(date, next) ?? slot);
    setFood(next);
    focusQuantity();
  }

  const others = (day: WeekDay | undefined) =>
    sum(day?.entries.filter((e) => e.id !== entry?.id) ?? []);
  const before = others(week.find((day) => day.date === date));
  const added = food && times(food.nutrition, ready ? Number(amount) : 0);
  return (
    <Dialog
      title={entry ? "Edit meal" : "Add meal"}
      sub={
        entry
          ? "Change servings, day or meal. Pick another item on the left to swap it."
          : weekName
      }
      action={{
        label: entry
          ? "Save changes"
          : `Add to ${weekday(date)} ${MEAL_NAMES[slot].toLowerCase()}`,
        disabled: !ready || saving,
      }}
      problem={problem}
      footStart={
        entry && (
          <DeleteButton
            question="Remove this meal from the plan?"
            asking={removing}
            saving={saving}
            onAsk={setRemoving}
            onDelete={() => onRemove(entry)}
          />
        )
      }
      onSubmit={() => onSave(food!, Number(amount), { date, slot })}
      onClose={onClose}
      onEscape={() => (removing ? setRemoving(false) : onClose())}
    >
      <div className={form.dlgBody}>
        <FoodPicker
          foods={foods}
          recipesFirst
          groupsOf={(found, searching) => {
            const recipes = found.filter(isRecipe);
            const ingredients = {
              title: "Ingredients",
              foods: found.filter((f) => !isRecipe(f)),
            };
            if (searching)
              return [{ title: "Recipes", foods: recipes }, ingredients];
            return [
              {
                title: `For ${MEAL_NAMES[slot].toLowerCase()}`,
                foods: recipes.filter((f) => f.meals!.includes(slot)),
              },
              {
                title: "Other recipes",
                foods: recipes.filter((f) => !f.meals!.includes(slot)),
              },
              ingredients,
            ];
          }}
          thumbOf={(f) => <DishThumb food={f} size="sm" />}
          picked={food}
          onPick={pick}
        />
        <div className={form.detail}>
          {food && added ? (
            <div className={form.detailBody}>
              <FoodHead
                food={food}
                thumb={<DishThumb food={food} size="lg" meal={slot} />}
              />
              <Quantity
                ref={quantity}
                food={food}
                amount={amount}
                onAmount={setAmount}
              />
              <DayPick
                week={week}
                kcalOf={(day) => others(day).kcal}
                goal={targets?.kcal}
                today={today}
                date={date}
                onDate={setDate}
              />
              <MealPick
                slot={slot}
                onSlot={(next) => {
                  setSlot(next);
                  setSlotChosen(true);
                }}
              />
              <Preview
                before={before}
                added={added}
                shown={{
                  kcal: before.kcal + added.kcal,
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
                    This {entry ? "meal is" : "adds"}{" "}
                    <b>{number(Math.round(added.kcal))} kcal</b> ·{" "}
                    {number(Math.round(added.protein))} g protein.{" "}
                    {targets && (
                      <Landing
                        day={longWeekday(date)}
                        kcal={before.kcal + added.kcal}
                        goal={targets.kcal}
                      />
                    )}
                  </>
                ) : (
                  "Set a valid amount to see the day."
                )}
              </Preview>
            </div>
          ) : (
            <NothingPicked title="Pick a recipe or an ingredient">
              Servings, the day, the meal and what it does to that day show up
              here, live.
            </NothingPicked>
          )}
        </div>
      </div>
    </Dialog>
  );
}

type LandingProps = { day: string; kcal: number; goal: number };

/** "Friday lands on target." */
function Landing({ day, kcal, goal }: LandingProps) {
  const number = useNumber();
  const off = number(Math.round(Math.abs(kcal - goal)));
  const status = dayStatus(kcal, goal);
  return (
    <>
      {day}{" "}
      {status === "on" ? (
        <b>lands on target</b>
      ) : status === "over" ? (
        <b className={form.isOver}>goes ▲ {off} kcal over</b>
      ) : (
        <b>still has {off} kcal left</b>
      )}
      .
    </>
  );
}

type DayPickProps = {
  week: WeekDay[];
  kcalOf: (day: WeekDay) => number;
  goal: number | undefined;
  today: string;
  date: string;
  onDate: (date: string) => void;
};

/** The seven days, each with how full it is. */
function DayPick({ week, kcalOf, goal, today, date, onDate }: DayPickProps) {
  const number = useNumber();
  return (
    <fieldset className={form.fs}>
      <legend className={form.lbl}>Day</legend>
      <div className={styles.daypick}>
        {week.map((day) => {
          const kcal = kcalOf(day);
          const over = goal && dayStatus(kcal, goal) === "over";
          return (
            <div key={day.date}>
              <input
                type="radio"
                name="day"
                id={`day-opt-${day.date}`}
                checked={day.date === date}
                onChange={() => onDate(day.date)}
              />
              <label
                htmlFor={`day-opt-${day.date}`}
                className={day.date === today ? styles.isToday : ""}
                title={`${number(Math.round(kcal))} kcal planned`}
              >
                {weekday(day.date)} <b>{Number(day.date.slice(-2))}</b>
                {goal && (
                  <s>
                    <i
                      className={over ? styles.isOver : ""}
                      style={{
                        width: `${Math.min((kcal / goal) * 100, 100)}%`,
                      }}
                    />
                  </s>
                )}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
