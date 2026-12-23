import type { Category, ItemMeal } from "@nutrigo/shared";
import { type ReactNode, useId, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { weekday } from "./dates.ts";
import { MEAL_NAMES } from "./day.ts";
import { DishDrawing } from "./DishDrawing.tsx";
import { MEAL_COLOUR } from "./meal-colour.ts";
import styles from "./MealsPop.module.css";
import { plural } from "./plural.ts";

/** A planned meal that needs the food. */
export type Use = Pick<ItemMeal, "date" | "slot" | "recipe"> & {
  /** "2 servings". Null without a recipe. */
  servings: string | null;
  /** "150 g" of the food. */
  amount: string;
};

type Props = {
  id: string | number;
  food: { label: string; category: Category };
  /** Under the food's name. */
  summary: string;
  uses: Use[];
  /** The bottom line. */
  foot: ReactNode;
  className: string | undefined;
  label?: string;
  /** The button's text. */
  children: ReactNode;
};

/** A button that shows the planned meals behind a food. The browser places and closes it (popover). */
export function MealsPop({ className, label, children, ...content }: Props) {
  const id = `meals-${content.id}`;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        id={`${id}-button`}
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        popoverTarget={id}
      >
        {children}
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`Planned meals with ${content.food.label}`}
        className={`${ui.page} ${styles.pop}`}
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        {open && <Meals {...content} closes={id} />}
      </div>
    </>
  );
}

type MealsProps = Pick<Props, "food" | "summary" | "uses" | "foot"> & {
  closes: string;
};

function Meals({ food, summary, uses, foot, closes }: MealsProps) {
  const { label, category } = food;
  const titleId = useId();
  const today = new Date().toLocaleDateString("en-CA");
  return (
    <>
      <div className={styles.popH}>
        <FoodThumb category={category} size="sm" />
        <div>
          <b id={titleId}>{label}</b>
          <small>{summary}</small>
        </div>
        <button
          type="button"
          className={`${ui.iconBtn} ${styles.iconBtn}`}
          aria-label="Close"
          popoverTarget={closes}
          popoverTargetAction="hide"
          autoFocus
        >
          <Icon name="close" />
        </button>
      </div>
      <ul className={styles.popL} aria-labelledby={titleId}>
        {uses.map(({ date, slot, recipe, servings, amount }, i) => (
          <li
            key={i}
            className={`${MEAL_COLOUR[slot]} ${date < today ? styles.isPast : ""}`}
          >
            <span className={styles.popD}>
              {weekday(date)} {Number(date.slice(-2))}
            </span>
            <i className={styles.popDot} />
            {recipe ? (
              <span
                className={`${styles.artXs} ${MEAL_COLOUR[recipe.mealType]}`}
              >
                <DishDrawing drawing={recipe.drawing} meal={recipe.mealType} />
              </span>
            ) : (
              <FoodThumb category={category} size="xs" />
            )}
            <span className={styles.popN}>
              <b>{recipe?.name ?? label}</b>
              <small>
                {MEAL_NAMES[slot]}
                {recipe && ` · ${servings}`}
              </small>
            </span>
            <em>{amount}</em>
          </li>
        ))}
      </ul>
      <div className={styles.popF}>{foot}</div>
    </>
  );
}

/** The arrow of the bottom line. */
export const Arrow = () => <span className={styles.popArrow}>→</span>;

type SummaryProps = {
  uses: Pick<ItemMeal, "recipe">[];
  category: Category;
  /** Around the drawings. */
  className: string | undefined;
  children?: ReactNode;
};

/** The button's text: up to three recipes drawn, then "3 recipes +1" or "2 meals". */
export function UsesSummary({
  uses,
  category,
  className,
  children,
}: SummaryProps) {
  const recipes = [
    ...new Map(
      uses.flatMap(({ recipe }) => (recipe ? [[recipe.id, recipe]] : [])),
    ).values(),
  ];
  const isAlone = uses.some(({ recipe }) => !recipe);
  return (
    <>
      <span className={className} aria-hidden="true">
        {recipes.slice(0, 3).map(({ id, drawing, mealType }) => (
          <span key={id} className={MEAL_COLOUR[mealType]}>
            <DishDrawing drawing={drawing} meal={mealType} />
          </span>
        ))}
        {!recipes.length && (
          <span className={MEAL_COLOUR.lunch}>
            <FoodThumb category={category} size="xs" />
          </span>
        )}
      </span>
      {children}
      {recipes.length
        ? `${plural(recipes.length, "recipe")}${isAlone ? " +1" : ""}`
        : plural(uses.length, "meal")}
    </>
  );
}
