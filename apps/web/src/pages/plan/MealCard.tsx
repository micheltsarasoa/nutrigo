import type { MealEntry } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { quantityOf, quantityText } from "../shared/day.ts";
import { type Menu, MenuButton } from "../shared/MenuButton.tsx";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { MEAL_DRAG } from "./drag.ts";
import styles from "./MealCard.module.css";

type Props = {
  entry: MealEntry;
  menu: Menu;
  /** Only the name and the macro bar. */
  compact: boolean;
  /** The last change touched it. */
  isNew: boolean;
  isDragged: boolean;
  /** What is dragged lands above it. */
  dropBefore: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

/** A planned meal: a card for a recipe, a small row for an ingredient. */
export function MealCard({
  entry,
  menu,
  compact,
  isNew,
  isDragged,
  dropBefore,
  onEdit,
  onDelete,
}: Props) {
  const number = useNumber();
  const { recipeName: name, nutrition, eatenAt } = entry;
  const amount = quantityOf(entry);
  const quantity = quantityText(entry, amount, number);
  const kcal = number(Math.round(nutrition.kcal * amount));
  const isRecipe = !entry.ingredientId;
  const label = `${name}, ${quantity}, ${kcal} kcal${eatenAt ? ", eaten" : ""}. Edit`;
  return (
    <div
      className={[
        styles.ent,
        isRecipe ? styles.mc : styles.mi,
        compact && styles.isCompact,
        eatenAt && styles.isEaten,
        isNew && styles.isNew,
        isDragged && styles.isDragging,
        dropBefore && styles.dropBefore,
      ]
        .filter(Boolean)
        .join(" ")}
      data-entry={entry.id}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "copyMove";
        event.dataTransfer.setData(MEAL_DRAG, String(entry.id));
      }}
      onKeyDown={(event) => {
        if (event.key !== "Delete" && event.key !== "Backspace") return;
        event.preventDefault();
        onDelete();
      }}
    >
      {isRecipe ? (
        <button type="button" className={styles.mcOpen} onClick={onEdit}>
          <span className={ui.srOnly}>{label}</span>
          {!compact && (
            <span className={styles.mcArt} aria-hidden="true">
              <DishDrawing drawing={entry.drawing} meal={entry.slot} />
              {amount !== 1 && <span className={styles.mcSrv}>×{amount}</span>}
              {eatenAt && (
                <span className={styles.mcTick}>
                  <Icon name="check" />
                </span>
              )}
            </span>
          )}
          <span className={styles.mcBody} aria-hidden="true">
            <span className={styles.mcName}>{name}</span>
            {!compact && (
              <span className={styles.mcMeta}>
                <span>{quantity}</span>
                <span>
                  <b>{kcal}</b> kcal
                </span>
              </span>
            )}
            <span className={styles.mcSplit}>
              <i className={styles.c} style={{ flex: nutrition.carbs * 4 }} />
              <i className={styles.p} style={{ flex: nutrition.protein * 4 }} />
              <i className={styles.f} style={{ flex: nutrition.fat * 9 }} />
            </span>
          </span>
        </button>
      ) : (
        <button type="button" className={styles.miOpen} onClick={onEdit}>
          <FoodThumb category={entry.category} size="xs" />
          <span className={styles.miTxt} aria-hidden="true">
            <span className={styles.miName}>{name}</span>
            <span className={styles.miG}>
              {quantity} · {kcal} kcal
            </span>
          </span>
          {eatenAt && <span className={styles.miTickd} aria-hidden="true" />}
          <span className={ui.srOnly}>{label}</span>
        </button>
      )}
      <MenuButton
        className={isRecipe ? styles.mcMore : styles.miMore}
        label={`Actions for ${name}`}
        {...menu}
      >
        <Icon name="more" />
      </MenuButton>
    </div>
  );
}

type ConfirmProps = { name: string; onKeep: () => void; onRemove: () => void };

/** Takes the place of the card until the answer. */
export const ConfirmRemoval = ({ name, onKeep, onRemove }: ConfirmProps) => (
  <div
    className={`${styles.ent} ${styles.mcConfirm}`}
    role="group"
    aria-label="Confirm removal"
    onKeyDown={(event) => event.key === "Escape" && onKeep()}
  >
    <p>
      Remove <b>{name}</b>?
    </p>
    <div>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${styles.btn}`}
        onClick={onKeep}
      >
        Keep
      </button>
      <button
        type="button"
        autoFocus
        className={`${ui.btn} ${ui.btnDanger} ${styles.btn}`}
        onClick={onRemove}
      >
        Remove
      </button>
    </div>
  </div>
);
