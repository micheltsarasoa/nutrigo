import type { SuggestedMeal } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { shortDate } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import styles from "./MealCard.module.css";

type Props = {
  meal: SuggestedMeal;
  drawing: string | null | undefined;
  compact: boolean;
  saving: boolean;
  /** The first one: it takes the focus, so it comes into view. */
  isFirst: boolean;
  onAccept: () => void;
  onSkip: () => void;
};

/** A suggested meal in its slot, with a dashed look, to accept or skip. */
export function SuggestionCard({
  meal,
  drawing,
  compact,
  saving,
  isFirst,
  onAccept,
  onSkip,
}: Props) {
  const number = useNumber();
  const { name, slot, date, servings } = meal;
  const whole = (n: number) => number(Math.round(n));
  return (
    <div
      className={`${styles.mc} ${styles.isGhost}`}
      role="group"
      aria-label={`Suggestion: ${name}, ${servings} serv., ${whole(meal.kcal)} kcal`}
    >
      {!compact && (
        <span className={styles.mcArt} aria-hidden="true">
          <DishDrawing drawing={drawing} meal={slot} />
          {servings !== 1 && <span className={styles.mcSrv}>×{servings}</span>}
        </span>
      )}
      <span className={styles.mcBody}>
        <span className={styles.mcName}>{name}</span>
        <span className={styles.mcMeta}>
          <span>{servings} serv.</span>
          <span>
            <b>+{whole(meal.kcal)}</b> kcal
          </span>
        </span>
        {!compact && (
          <span className={styles.mcWhy}>
            aims at {whole(meal.aimKcal)} kcal · {whole(meal.protein)} g protein
          </span>
        )}
      </span>
      <span className={styles.mcGacts}>
        <button
          type="button"
          className={styles.yes}
          autoFocus={isFirst}
          aria-label={`Add ${name} to ${shortDate(date)} ${MEAL_NAMES[slot]}`}
          disabled={saving}
          onClick={onAccept}
        >
          <Icon name="check" />
        </button>
        <button
          type="button"
          className={styles.no}
          aria-label={`Skip ${name}`}
          onClick={onSkip}
        >
          <Icon name="close" />
        </button>
      </span>
    </div>
  );
}
