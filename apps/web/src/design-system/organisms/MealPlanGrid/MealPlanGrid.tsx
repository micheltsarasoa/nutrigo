import {
  type MealEntry,
  type MealType,
  type Plan,
  plannedKcal,
} from "@nutrigo/shared";
import { Fragment } from "react";
import { Button } from "../../atoms/Button/index.ts";
import { Pill } from "../../atoms/Pill/index.ts";
import { DayHead } from "../../molecules/DayHead/index.ts";
import { MealAddSlot } from "../../molecules/MealAddSlot/index.ts";
import { MealMiniCard } from "../../molecules/MealMiniCard/index.ts";
import { RECIPE_DRAG } from "../RecipePicker/index.ts";
import { useNumber } from "../../../locale.tsx";
import styles from "./MealPlanGrid.module.css";

const SLOTS = [
  { slot: "breakfast", label: "Breakfast", pill: "green" },
  { slot: "lunch", label: "Lunch", pill: "yellow" },
  { slot: "snack", label: "Snack", pill: "grey" },
  { slot: "dinner", label: "Dinner", pill: "orange" },
] as const;

type Props = {
  plan: Plan;
  target?: number;
  onDropRecipe?: (id: number, date: string, slot: MealType) => void;
  /** The date to highlight as today, if it is in this week. */
  today: string | null;
  selectedDate: string;
  loading?: boolean;
  error?: boolean;
  onSelectDay: (date: string) => void;
  onAdd: (date: string, slot: MealType) => void;
  onOpenEntry: (entry: MealEntry) => void;
  onDropEntry?: (
    entry: MealEntry,
    date: string,
    slot: MealType,
    copy: boolean,
  ) => void;
  onRetry: () => void;
};

const dow = (date: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${date}T00:00:00Z`));
const kcal = (entries: MealEntry[]) => Math.round(plannedKcal(entries));

// .plan from Meal Plan: a slot column × 7 day columns. The slot column shows the selected
// day's kcal (SPEC-003 §4). Props only: the page fetches and mutates.
export function MealPlanGrid({
  plan,
  target,
  onDropRecipe,
  today,
  selectedDate,
  loading = false,
  error = false,
  onSelectDay,
  onAdd,
  onOpenEntry,
  onDropEntry,
  onRetry,
}: Props) {
  const n = useNumber();
  if (loading) {
    return (
      <p role="status" className={styles.status}>
        Loading the meal plan…
      </p>
    );
  }
  if (error) {
    return (
      <div role="alert" className={styles.status}>
        <p>Couldn’t load the meal plan.</p>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    );
  }

  const selected = plan.days.find((d) => d.date === selectedDate);
  return (
    // Not a landmark: the page's <main> is one.
    <div className={styles.plan} role="group" aria-label="Meal plan">
      <div className={styles.grid}>
        <div />
        {plan.days.map((day) => (
          <DayHead
            key={day.date}
            dow={dow(day.date)}
            dayNumber={Number(day.date.slice(8))}
            kcal={kcal(Object.values(day.slots).flat())}
            target={target}
            openSlots={
              SLOTS.filter(({ slot }) => day.slots[slot].length === 0).length
            }
            isToday={day.date === today}
            isSelected={day.date === selectedDate}
            onSelect={() => onSelectDay(day.date)}
          />
        ))}
        {SLOTS.map(({ slot, label, pill }) => (
          <Fragment key={slot}>
            <div className={styles.slotCell}>
              <Pill variant={pill}>{label}</Pill>
              <span className={styles.slotKcal} data-slot-kcal>
                {n(kcal(selected?.slots[slot] ?? []))} kcal
              </span>
            </div>
            {plan.days.map((day) => {
              const entries = day.slots[slot];
              return (
                <div
                  key={day.date}
                  className={styles.cell}
                  onDragOver={(event) => {
                    const types = event.dataTransfer.types;
                    if (
                      (onDropEntry &&
                        types.includes("application/x-nutrigo-meal")) ||
                      (onDropRecipe && types.includes(RECIPE_DRAG))
                    )
                      event.preventDefault();
                  }}
                  onDrop={(event) => {
                    const recipeId = Number(
                      event.dataTransfer.getData(RECIPE_DRAG),
                    );
                    if (
                      onDropRecipe &&
                      Number.isSafeInteger(recipeId) &&
                      recipeId > 0
                    ) {
                      event.preventDefault();
                      onDropRecipe(recipeId, day.date, slot);
                      return;
                    }
                    if (!onDropEntry) return;
                    const id = Number(
                      event.dataTransfer.getData("application/x-nutrigo-meal"),
                    );
                    const entry = plan.days
                      .flatMap((d) => Object.values(d.slots).flat())
                      .find((e) => e.id === id);
                    if (
                      !entry ||
                      (!event.altKey &&
                        entry.date === day.date &&
                        entry.slot === slot)
                    )
                      return;
                    event.preventDefault();
                    onDropEntry(entry, day.date, slot, event.altKey);
                  }}
                >
                  {entries.length === 0 ? (
                    <MealAddSlot
                      label={`Add ${slot} on ${dow(day.date)}`}
                      onAdd={() => onAdd(day.date, slot)}
                    />
                  ) : (
                    entries.map((e) => (
                      <MealMiniCard
                        key={e.id}
                        name={e.recipeName}
                        kcalPerServing={e.kcalPerServing}
                        servings={e.servings}
                        grams={Boolean(e.ingredientId)}
                        photo={null}
                        mosaic={[]}
                        mealType={slot}
                        onOpen={() => onOpenEntry(e)}
                        onDragStart={
                          onDropEntry
                            ? (event) => {
                                event.dataTransfer.effectAllowed = "copyMove";
                                event.dataTransfer.setData(
                                  "application/x-nutrigo-meal",
                                  String(e.id),
                                );
                              }
                            : undefined
                        }
                      />
                    ))
                  )}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
