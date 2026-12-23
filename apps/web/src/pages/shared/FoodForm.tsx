import { MealType } from "@nutrigo/shared";
import { Fragment, type ReactNode, type Ref } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { MEAL_NAMES } from "./day.ts";
import styles from "./Dialog.module.css";
import {
  amountText,
  type Food,
  isRecipe,
  isValid,
  kcalPer,
  times,
} from "./foods.ts";
import { SourceTag } from "./SourceTag.tsx";

// The parts of the dialogs that add or edit a food.

type NothingPickedProps = { title: string; children: string };

export const NothingPicked = ({ title, children }: NothingPickedProps) => (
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
    <strong>{title}</strong>
    <p>{children}</p>
  </div>
);

type FoodHeadProps = { food: Food; thumb: ReactNode };

export function FoodHead({ food, thumb }: FoodHeadProps) {
  const number = useNumber();
  const { carbs, protein, fat } = times(
    food.nutrition,
    isRecipe(food) ? 1 : 100,
  );
  const g = (n: number) => `${Math.round(n * 10) / 10} g`;
  return (
    <div className={styles.foodHead}>
      {thumb}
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
  legend?: string;
  ref?: Ref<HTMLInputElement>;
  food: Food;
  amount: string;
  onAmount: (amount: string) => void;
};

export function Quantity({
  legend = "Quantity",
  ref,
  food,
  amount,
  onAmount,
}: QuantityProps) {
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
      <legend className={styles.lbl}>{legend}</legend>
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

export const MealPick = ({ slot, onSlot }: MealPickProps) => (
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

type DeleteProps = {
  question: string;
  asking: boolean;
  saving: boolean;
  onAsk: (asking: boolean) => void;
  onDelete: () => void;
};

/** Delete, which asks first. */
export const DeleteButton = ({
  question,
  asking,
  saving,
  onAsk,
  onDelete,
}: DeleteProps) =>
  asking ? (
    <div className={styles.delc}>
      <span>{question}</span>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
        onClick={() => onAsk(false)}
      >
        Keep
      </button>
      <button
        type="button"
        autoFocus
        className={`${ui.btn} ${ui.btnSm} ${ui.btnDanger}`}
        disabled={saving}
        onClick={onDelete}
      >
        Remove
      </button>
    </div>
  ) : (
    <button
      type="button"
      className={`${ui.btn} ${ui.btnDangerText}`}
      onClick={() => onAsk(true)}
    >
      <Icon name="trash" />
      Delete
    </button>
  );
