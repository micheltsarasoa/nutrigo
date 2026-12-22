import { type MealEntry, MealType, type Targets } from "@nutrigo/shared";
import { Fragment, useEffect, useRef, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { type Day, MEAL_NAMES, sum } from "../shared/day.ts";
import styles from "./EntryDialog.module.css";
import {
  amountText,
  type Food,
  isRecipe,
  isValid,
  kcalPer,
  times,
} from "./foods.ts";
import { FoodPicker } from "./FoodPicker.tsx";
import { Preview } from "./Preview.tsx";
import { SourceTag } from "./SourceTag.tsx";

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
  const dialog = useRef<HTMLDialogElement>(null);
  const quantity = useRef<HTMLInputElement>(null);
  const [food, setFood] = useState(draft.food);
  const [amount, setAmount] = useState(
    String(draft.amount ?? draft.food?.usual ?? ""),
  );
  const [slot, setSlot] = useState(draft.slot);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  // A picked food: its quantity is next.
  useEffect(() => quantity.current?.select(), [food]);

  const ready = food && isValid(food, Number(amount));
  function pick(next: Food) {
    if (next.key !== food?.key) setAmount(String(next.usual));
    setFood(next);
    quantity.current?.select();
  }

  return (
    <dialog
      ref={dialog}
      className={`${ui.page} ${styles.dlg} ${entry ? styles.isEdit : ""}`}
      aria-labelledby="entry-title"
      onCancel={(event) => {
        event.preventDefault();
        if (removing) setRemoving(false);
        else onClose();
      }}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
    >
      <form
        className={styles.dlgForm}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !saving) onSave(food, Number(amount), slot);
        }}
      >
        <header className={styles.dlgHead}>
          <div>
            <h2 className={styles.dlgTitle} id="entry-title">
              {entry ? "Edit entry" : "Add food"}
            </h2>
            <p className={styles.dlgSub}>
              {when}
              {future && " · logged as planned"}
            </p>
          </div>
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Close"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className={styles.dlgBody}>
          {!entry && (
            <FoodPicker
              foods={foods}
              recent={recent}
              picked={food}
              autoFocus={!food}
              onPick={pick}
            />
          )}
          <div className={styles.detail}>
            {food ? (
              <div className={styles.detailBody}>
                <FoodHead food={food} />
                <Quantity
                  ref={quantity}
                  food={food}
                  amount={amount}
                  onAmount={setAmount}
                />
                <MealPick slot={slot} onSlot={setSlot} />
                <Preview
                  added={times(food.nutrition, ready ? Number(amount) : 0)}
                  before={dayWithout(day, entry, future)}
                  future={future}
                  targets={targets}
                />
              </div>
            ) : (
              <NothingPicked />
            )}
          </div>
        </div>
        <footer className={styles.dlgFoot}>
          {problem && (
            <p className={styles.err} role="alert">
              {problem}
            </p>
          )}
          {entry && !removing && (
            <button
              type="button"
              className={`${ui.btn} ${ui.btnDangerText}`}
              onClick={() => setRemoving(true)}
            >
              <Icon name="trash" />
              Delete
            </button>
          )}
          {entry && removing && (
            <div className={styles.delc}>
              <span>Remove this entry?</span>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
                onClick={() => setRemoving(false)}
              >
                Keep
              </button>
              <button
                type="button"
                autoFocus
                className={`${ui.btn} ${ui.btnSm} ${ui.btnDanger}`}
                disabled={saving}
                onClick={() => onRemove(entry)}
              >
                Remove
              </button>
            </div>
          )}
          <span className={styles.spacer} />
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`${ui.btn} ${ui.btnPrimary}`}
            disabled={!ready || saving}
          >
            {entry ? "Save changes" : `Add to ${MEAL_NAMES[slot]}`}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

const NothingPicked = () => (
  <div className={styles.detailEmpty}>
    <svg
      viewBox="0 0 120 96"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <ellipse className={styles.a} cx="60" cy="58" rx="46" ry="30" />
      <path className={styles.b} d="M20 50h80a40 32 0 0 1-80 0z" />
      <path d="M46 36c0-5 4-6 4-11M60 36c0-5 4-6 4-11M74 36c0-5 4-6 4-11M44 84h32" />
    </svg>
    <strong>Pick a food or a recipe</strong>
    <p>
      Its nutrition, your quantity and what it does to the day show up here,
      live.
    </p>
  </div>
);

/** What counts on that day before saving: eaten, plus planned for a day to come. */
const dayWithout = (day: Day, entry: MealEntry | undefined, future: boolean) =>
  sum(day.entries.filter((e) => e.id !== entry?.id && (future || e.eatenAt)));

function FoodHead({ food }: { food: Food }) {
  const number = useNumber();
  const { carbs, protein, fat } = times(
    food.nutrition,
    isRecipe(food) ? 1 : 100,
  );
  const g = (n: number) => `${Math.round(n * 10) / 10} g`;
  return (
    <div className={styles.foodHead}>
      <FoodThumb category={food.category} size="lg" />
      <div>
        <h3>{food.name}</h3>
        <p>
          <SourceTag food={food} /> {kcalPer(food, number)} · carbs {g(carbs)} ·
          protein {g(protein)} · fat {g(fat)}
        </p>
      </div>
    </div>
  );
}

type QuantityProps = {
  ref: React.Ref<HTMLInputElement>;
  food: Food;
  amount: string;
  onAmount: (amount: string) => void;
};

function Quantity({ ref, food, amount, onAmount }: QuantityProps) {
  const number = useNumber();
  const recipe = isRecipe(food);
  const invalid = amount !== "" && !isValid(food, Number(amount));
  const presets = new Set([
    ...(recipe ? [0.5, 1, 1.5, 2] : [50, 100, 150]),
    food.usual,
  ]);
  /** To the next round number: halves for servings, 5 or 10 g. */
  function step(way: 1 | -1) {
    const now = Number(amount) || food.usual;
    const size = recipe ? 0.5 : now < 50 || (now === 50 && way < 0) ? 5 : 10;
    const next =
      way > 0
        ? Math.floor(now / size) * size + size
        : Math.ceil(now / size) * size - size;
    onAmount(String(Math.max(next, recipe ? 0.5 : 1)));
  }
  return (
    <fieldset className={styles.fs}>
      <legend className={styles.lbl}>Quantity</legend>
      <div className={styles.qty}>
        <div className={`${styles.stepper} ${invalid ? styles.isInvalid : ""}`}>
          <button type="button" aria-label="Less" onClick={() => step(-1)}>
            <Icon name="minus" />
          </button>
          <input
            ref={ref}
            type="number"
            inputMode="decimal"
            step="any"
            aria-label={recipe ? "Quantity in servings" : "Quantity in grams"}
            aria-describedby="qty-error"
            aria-invalid={invalid}
            value={amount}
            onChange={(event) => onAmount(event.target.value)}
          />
          <span className={styles.unit} aria-hidden="true">
            {recipe ? "serv." : "g"}
          </span>
          <button type="button" aria-label="More" onClick={() => step(1)}>
            <Icon name="add" />
          </button>
        </div>
        <div
          className={styles.qchips}
          role="group"
          aria-label="Quick quantities"
        >
          {[...presets].map((preset) => (
            <button
              key={preset}
              type="button"
              className={styles.qchip}
              aria-pressed={Number(amount) === preset}
              onClick={() => onAmount(String(preset))}
            >
              {amountText(food, preset, number)}
            </button>
          ))}
        </div>
      </div>
      <p className={styles.err} id="qty-error" aria-live="polite">
        {invalid &&
          (recipe
            ? "Enter 0.5 to 20 servings, by halves."
            : "Enter a quantity between 1 and 5000 g.")}
      </p>
    </fieldset>
  );
}

type MealPickProps = { slot: MealType; onSlot: (slot: MealType) => void };

const MealPick = ({ slot, onSlot }: MealPickProps) => (
  <fieldset className={styles.fs}>
    <legend className={styles.lbl}>Meal</legend>
    <div className={styles.mealpick}>
      {MealType.options.map((meal) => (
        <Fragment key={meal}>
          <input
            type="radio"
            name="meal"
            id={`meal-opt-${meal}`}
            checked={meal === slot}
            onChange={() => onSlot(meal)}
          />
          <label htmlFor={`meal-opt-${meal}`} className={styles[meal]}>
            <Icon name={meal} />
            {MEAL_NAMES[meal]}
          </label>
        </Fragment>
      ))}
    </div>
  </fieldset>
);
