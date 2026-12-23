import { type Dish, Difficulty, DISHES, MealType } from "@nutrigo/shared";
import { type CSSProperties, Fragment, type ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { MEAL_NAMES } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { COLOUR_CHOICES, DISH_CHOICES } from "./dishes.ts";
import { numberOf, toggled } from "./draft.ts";
import type { BlockProps } from "./Editor.tsx";
import styles from "./Editor.module.css";
import { DIFFICULTY } from "./library.ts";

/** The name, the meals, the servings, the times and the drawing. */
export function Basics({ draft, problems, set }: BlockProps) {
  const { mealTypes } = draft;
  return (
    <>
      <Field id="ed-name" label="Name" problem={problems.name}>
        {(aria) => (
          <input
            {...aria}
            className={`${styles.inp} ${styles.inpTitle}`}
            type="text"
            autoComplete="off"
            maxLength={100}
            placeholder="e.g. Gratin de courgettes"
            value={draft.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        )}
      </Field>
      <Field id="ed-description" label="Short description" isOptional>
        {(aria) => (
          <textarea
            {...aria}
            className={styles.inp}
            rows={2}
            maxLength={2000}
            placeholder="What makes it worth cooking again?"
            value={draft.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        )}
      </Field>
      <fieldset className={form.fs}>
        <legend className={form.lbl}>Meal types</legend>
        <div
          className={`${form.mealpick} ${styles.mealpick} ${styles.isCheck} ${problems.mealTypes ? styles.isInvalid : ""}`}
        >
          {MealType.options.map((meal) => (
            <Fragment key={meal}>
              <input
                type="checkbox"
                id={`ed-meal-${meal}`}
                checked={mealTypes.includes(meal)}
                aria-invalid={Boolean(problems.mealTypes)}
                aria-describedby="ed-meals-problem"
                onChange={() => set({ mealTypes: toggled(mealTypes, meal) })}
              />
              <label htmlFor={`ed-meal-${meal}`} className={form[meal]}>
                <Icon name={meal} />
                {MEAL_NAMES[meal]}
              </label>
            </Fragment>
          ))}
        </div>
        <p className={form.err} id="ed-meals-problem" aria-live="polite">
          {problems.mealTypes}
        </p>
        <label className={styles.veggie}>
          <input
            type="checkbox"
            checked={draft.isVeggie}
            onChange={(event) => set({ isVeggie: event.target.checked })}
          />
          Veggie: no meat or fish
        </label>
      </fieldset>
      <div className={styles.frow}>
        <Servings draft={draft} problems={problems} set={set} />
        {(["prepMin", "cookMin"] as const).map((key) => (
          <Field
            key={key}
            id={`ed-${key}`}
            label={key === "prepMin" ? "Prep" : "Cook"}
            problem={problems[key]}
          >
            {(aria) => (
              <div className={styles.unitbox}>
                <input
                  {...aria}
                  className={styles.inp}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={draft[key]}
                  onChange={(event) => set({ [key]: event.target.value })}
                />
                <span>min</span>
              </div>
            )}
          </Field>
        ))}
        <fieldset className={`${form.fs} ${styles.fld}`}>
          <legend className={`${form.lbl} ${styles.lbl}`}>Difficulty</legend>
          <div className={styles.rseg}>
            {Difficulty.options.map((level) => (
              <Fragment key={level}>
                <input
                  type="radio"
                  name="difficulty"
                  id={`ed-${level}`}
                  checked={draft.difficulty === level}
                  onChange={() => set({ difficulty: level })}
                />
                <label htmlFor={`ed-${level}`}>{DIFFICULTY[level]}</label>
              </Fragment>
            ))}
          </div>
        </fieldset>
      </div>
      <Illustration draft={draft} problems={problems} set={set} />
    </>
  );
}

type FieldProps = {
  id: string;
  label: string;
  isOptional?: boolean;
  problem?: string;
  /** The field, with what links it to its label and its problem. */
  children: (aria: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string;
  }) => ReactNode;
};

function Field({ id, label, isOptional, problem, children }: FieldProps) {
  const problemId = `${id}-problem`;
  return (
    <div className={styles.fld}>
      <label className={`${form.lbl} ${styles.lbl}`} htmlFor={id}>
        {label}
        {isOptional && <span className={styles.optional}> (optional)</span>}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(problem),
        "aria-describedby": problemId,
      })}
      <p
        className={`${form.err} ${styles.err}`}
        id={problemId}
        aria-live="polite"
      >
        {problem}
      </p>
    </div>
  );
}

function Servings({ draft, problems, set }: BlockProps) {
  const now = numberOf(draft.servings);
  const step = (by: 1 | -1) =>
    set({
      servings: String(
        Math.min(Math.max((Number.isInteger(now) ? now : 2) + by, 1), 50),
      ),
    });
  return (
    <Field id="ed-servings" label="Servings" problem={problems.servings}>
      {(aria) => (
        <div
          className={`${form.stepper} ${styles.stepper} ${problems.servings ? styles.isInvalid : ""}`}
        >
          <button
            type="button"
            aria-label="Fewer servings"
            onClick={() => step(-1)}
          >
            <Icon name="minus" />
          </button>
          <input
            {...aria}
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            step={1}
            value={draft.servings}
            onChange={(event) => set({ servings: event.target.value })}
          />
          <button
            type="button"
            aria-label="More servings"
            onClick={() => step(1)}
          >
            <Icon name="add" />
          </button>
        </div>
      )}
    </Field>
  );
}

const isDish = (dish: string | undefined): dish is Dish =>
  DISHES.some((known) => known === dish);

/** The dish, then its main colour. */
function Illustration({ draft, set }: BlockProps) {
  const meal = draft.mealTypes[0] ?? "dinner";
  const [dish, main, ...others] = draft.drawing?.split(" ") ?? [];
  const drawn = isDish(dish) ? dish : "bowl";
  const paint = (colour: string) => {
    const rest = others.length
      ? others
      : DISH_CHOICES[drawn].colours.split(" ").slice(1);
    set({ drawing: [drawn, colour, ...rest].join(" ") });
  };
  return (
    <fieldset className={form.fs}>
      <legend className={form.lbl}>Illustration</legend>
      <div className={styles.artbox}>
        <span
          className={`${styles.artprev} ${MEAL_COLOUR[meal]}`}
          aria-hidden="true"
        >
          <DishDrawing drawing={draft.drawing} meal={meal} />
        </span>
        <div>
          <div className={styles.artpick} role="radiogroup" aria-label="Dish">
            {DISHES.map((choice) => {
              const { name, colours } = DISH_CHOICES[choice];
              const drawing =
                choice === dish ? draft.drawing! : `${choice} ${colours}`;
              return (
                <Fragment key={choice}>
                  <input
                    type="radio"
                    name="dish"
                    id={`ed-dish-${choice}`}
                    checked={choice === dish}
                    onChange={() => set({ drawing })}
                  />
                  <label htmlFor={`ed-dish-${choice}`} title={name}>
                    <DishDrawing drawing={drawing} meal={meal} />
                    <span className={ui.srOnly}>{name}</span>
                  </label>
                </Fragment>
              );
            })}
          </div>
          <div
            className={styles.swatches}
            role="radiogroup"
            aria-label="Main colour"
          >
            {Object.entries(COLOUR_CHOICES).map(([colour, name]) => (
              <Fragment key={colour}>
                <input
                  type="radio"
                  name="colour"
                  id={`ed-colour-${colour}`}
                  checked={colour === main}
                  onChange={() => paint(colour)}
                />
                <label
                  htmlFor={`ed-colour-${colour}`}
                  style={{ "--sw": `var(--f-${colour})` } as CSSProperties}
                  title={name}
                >
                  <span className={ui.srOnly}>{name}</span>
                </label>
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </fieldset>
  );
}
