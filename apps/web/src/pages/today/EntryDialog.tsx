import type { MealEntry, MealType, Targets } from "@nutrigo/shared";
import { useEffect, useRef, useState } from "react";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { type Day, MEAL_NAMES, sum } from "../shared/day.ts";
import { Dialog } from "../shared/Dialog.tsx";
import styles from "../shared/Dialog.module.css";
import {
  DeleteButton,
  FoodHead,
  MealPick,
  NothingPicked,
  Quantity,
} from "../shared/FoodForm.tsx";
import { FoodPicker } from "../shared/FoodPicker.tsx";
import { type Food, isValid, times } from "../shared/foods.ts";
import { Preview } from "../shared/Preview.tsx";

/** What the dialog opens with. With `entry`, it edits it. */
export type Draft = {
  slot: MealType;
  food?: Food;
  amount?: number;
  entry?: MealEntry;
};

type Props = {
  draft: Draft;
  foods: Food[];
  recent: Food[];
  /** "Today · Fri 23 Oct 2026" */
  when: string;
  day: Day;
  future: boolean;
  targets: Targets | null;
  saving: boolean;
  problem: string | null;
  onSave: (food: Food, amount: number, slot: MealType) => void;
  onRemove: (entry: MealEntry) => void;
  onClose: () => void;
};

/** `#entry-dialog` of the prototype: pick a food, its quantity and its meal. */
export function EntryDialog({
  draft,
  foods,
  recent,
  when,
  day,
  future,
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
  const [food, setFood] = useState(draft.food);
  const [amount, setAmount] = useState(
    String(draft.amount ?? draft.food?.usual ?? ""),
  );
  const [slot, setSlot] = useState(draft.slot);
  const [removing, setRemoving] = useState(false);
  function focusQuantity() {
    quantity.current?.focus();
    quantity.current?.select();
  }
  // A picked food: its quantity is next.
  useEffect(focusQuantity, [food]);

  const ready = food && isValid(food, Number(amount));
  function pick(next: Food) {
    if (next.key !== food?.key) setAmount(String(next.usual));
    setFood(next);
    focusQuantity();
  }

  const before = dayWithout(day, entry, future);
  const added = food && times(food.nutrition, ready ? Number(amount) : 0);
  const after = before.kcal + (added?.kcal ?? 0);
  const left = targets && targets.kcal - after;
  return (
    <Dialog
      className={entry ? styles.isEdit : ""}
      title={entry ? "Edit entry" : "Add food"}
      sub={`${when}${future ? " · logged as planned" : ""}`}
      action={{
        label: entry ? "Save changes" : `Add to ${MEAL_NAMES[slot]}`,
        disabled: !ready || saving,
      }}
      problem={problem}
      footStart={
        entry && (
          <DeleteButton
            question="Remove this entry?"
            asking={removing}
            saving={saving}
            onAsk={setRemoving}
            onDelete={() => onRemove(entry)}
          />
        )
      }
      onSubmit={() => onSave(food!, Number(amount), slot)}
      onClose={onClose}
      onEscape={() => (removing ? setRemoving(false) : onClose())}
    >
      <div className={styles.dlgBody}>
        {!entry && (
          <FoodPicker
            foods={foods}
            groupsOf={(found, searching) => {
              if (searching) return [{ foods: found }];
              const latest = recent
                .filter((f) => found.includes(f))
                .slice(0, 6);
              return [
                { title: "Recent", foods: latest },
                {
                  title: "All foods and recipes",
                  foods: found.filter((f) => !latest.includes(f)),
                },
              ];
            }}
            picked={food}
            onPick={pick}
          />
        )}
        <div className={styles.detail}>
          {food && added ? (
            <div className={styles.detailBody}>
              <FoodHead
                food={food}
                thumb={<FoodThumb category={food.category} size="lg" />}
              />
              <Quantity
                ref={quantity}
                food={food}
                amount={amount}
                onAmount={setAmount}
              />
              <MealPick slot={slot} onSlot={setSlot} />
              <Preview
                before={before}
                added={added}
                shown={added}
                sign="+"
                unit="kcal"
                targets={targets}
              >
                {future ? "Planned day" : "Day"} after saving:{" "}
                <b>{number(Math.round(after))}</b>
                {left !== null && (
                  <>
                    {" "}
                    / {number(targets!.kcal)} kcal ·{" "}
                    {left >= 0 ? (
                      <>
                        <b>{number(Math.round(left))}</b> left
                      </>
                    ) : (
                      <b className={styles.isOver}>
                        +{number(Math.round(-left))} over ▲
                      </b>
                    )}
                  </>
                )}
              </Preview>
            </div>
          ) : (
            <NothingPicked title="Pick a food or a recipe">
              Its nutrition, your quantity and what it does to the day show up
              here, live.
            </NothingPicked>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/** What counts on that day before saving: eaten, plus planned for a day to come. */
const dayWithout = (day: Day, entry: MealEntry | undefined, future: boolean) =>
  sum(day.entries.filter((e) => e.id !== entry?.id && (future || e.eatenAt)));
