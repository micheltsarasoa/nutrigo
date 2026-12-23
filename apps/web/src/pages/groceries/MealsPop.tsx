import type { ShoppingItem } from "@nutrigo/shared";
import { type ReactNode, useId, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { weekday } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { plural } from "../shared/plural.ts";
import { packText } from "./list-text.ts";
import { keyOf, ownChangeOf } from "./list.ts";
import styles from "./MealsPop.module.css";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  item: ShoppingItem;
  className: string | undefined;
  /** The button's text. */
  children: ReactNode;
};

/** A button that shows the planned meals behind an item. The browser places and closes it (popover). */
export function MealsPop({ item, className, children }: Props) {
  const id = `meals-${keyOf(item)}`;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        id={`${id}-button`}
        className={className}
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
        aria-label={`Planned meals with ${item.label}`}
        className={`${ui.page} ${styles.pop}`}
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        {open && <Meals item={item} closes={id} />}
      </div>
    </>
  );
}

function Meals({ item, closes }: { item: ShoppingItem; closes: string }) {
  const text = useAmounts();
  const { money, quantity, signed } = text;
  const titleId = useId();
  const today = new Date().toLocaleDateString("en-CA");
  const {
    label,
    category,
    unit,
    estCostCents,
    planQuantity,
    meals = [],
  } = item;
  const own = ownChangeOf(item);
  return (
    <>
      <div className={styles.popH}>
        <FoodThumb category={category} size="sm" />
        <div>
          <b id={titleId}>{label}</b>
          <small>
            {quantity(item.quantity!, unit)} for{" "}
            {plural(meals.length, "planned meal")}
          </small>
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
        {meals.map(({ date, slot, recipe, servings, ...need }, i) => (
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
                {recipe &&
                  ` · ${text.number(servings)} of ${plural(recipe.servings, "serving")}`}
              </small>
            </span>
            <em>{quantity(need.quantity, need.unit)}</em>
          </li>
        ))}
      </ul>
      <div className={styles.popF}>
        <span>Σ merged</span>
        <b>{quantity(planQuantity ?? item.quantity!, unit)}</b>
        {own !== 0 && (
          <span>
            {signed(own)} {unit} yours
          </span>
        )}
        <span className={styles.popArrow}>→</span>
        <b>{packText(item, text) ?? "No price per pack"}</b>
        {estCostCents !== null && <b>~{money(estCostCents)}</b>}
      </div>
    </>
  );
}
