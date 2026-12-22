import type { MealEntry } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { quantityOf, quantityText } from "../shared/day.ts";
import { drawingOf } from "./demo.ts";
import { DishDrawing } from "./DishDrawing.tsx";
import { MEAL_DRAG } from "./drag.ts";
import styles from "./MealCard.module.css";

type Props = {
  entry: MealEntry;
  onOpen: () => void;
};

/** A planned meal: a card for a recipe, a small row for an ingredient. */
export function MealCard({ entry, onOpen }: Props) {
  const number = useNumber();
  const { recipeName: name, nutrition, eatenAt } = entry;
  const amount = quantityOf(entry);
  const quantity = quantityText(entry, amount, number);
  const kcal = number(Math.round(nutrition.kcal * amount));
  const isRecipe = !entry.ingredientId;
  const label = `${name}, ${quantity}, ${kcal} kcal${eatenAt ? ", eaten" : ""}. Edit`;
  return (
    <div
      className={`${styles.ent} ${isRecipe ? styles.mc : styles.mi} ${eatenAt ? styles.isEaten : ""}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "copyMove";
        event.dataTransfer.setData(MEAL_DRAG, String(entry.id));
      }}
    >
      {isRecipe ? (
        <button type="button" className={styles.mcOpen} onClick={onOpen}>
          <span className={ui.srOnly}>{label}</span>
          <span className={styles.mcArt} aria-hidden="true">
            <DishDrawing drawing={drawingOf(name, entry.slot)} />
            {amount !== 1 && <span className={styles.mcSrv}>×{amount}</span>}
            {eatenAt && (
              <span className={styles.mcTick}>
                <Icon name="check" />
              </span>
            )}
          </span>
          <span className={styles.mcBody} aria-hidden="true">
            <span className={styles.mcName}>{name}</span>
            <span className={styles.mcMeta}>
              <span>{quantity}</span>
              <span>
                <b>{kcal}</b> kcal
              </span>
            </span>
            <span className={styles.mcSplit}>
              <i className={styles.c} style={{ flex: nutrition.carbs * 4 }} />
              <i className={styles.p} style={{ flex: nutrition.protein * 4 }} />
              <i className={styles.f} style={{ flex: nutrition.fat * 9 }} />
            </span>
          </span>
        </button>
      ) : (
        <button type="button" className={styles.miOpen} onClick={onOpen}>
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
      <button
        type="button"
        className={isRecipe ? styles.mcMore : styles.miMore}
        aria-label={`Actions for ${name}`}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <Icon name="more" />
      </button>
    </div>
  );
}
