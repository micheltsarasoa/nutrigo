import { Pill } from "../../atoms/Pill/index.ts";
import { useNumber } from "../../../locale.tsx";
import styles from "./DayHead.module.css";

type Props = {
  /** Short weekday, e.g. "Mon". */
  dow: string;
  dayNumber: number;
  /** The day's planned kcal; 0 means no meals. */
  kcal: number;
  target?: number;
  openSlots?: number;
  isToday: boolean;
  isSelected: boolean;
  onSelect: () => void;
};

// .plan__dayhead from Meal Plan, plus the planned-kcal caption (owner decision, 2026-09-29).
export function DayHead({
  dow,
  dayNumber,
  kcal,
  target,
  openSlots,
  isToday,
  isSelected,
  onSelect,
}: Props) {
  const n = useNumber((v) => v.toLocaleString("en"));
  const goal = target && target > 0 ? target : undefined;
  const over = goal !== undefined && kcal > goal * 1.05;
  return (
    <button
      type="button"
      className={`${styles.head} ${isSelected ? styles.selected : ""}`}
      aria-pressed={isSelected}
      aria-current={isToday ? "date" : undefined}
      onClick={onSelect}
    >
      <span className={styles.dow}>{dow}</span>
      <span className={styles.num}>{dayNumber}</span>
      <Pill variant={over ? "orange" : kcal > 0 ? "green" : "outline"}>
        {kcal > 0 ? `${n(kcal)} kcal` : "No meals"}
      </Pill>
      {goal && kcal > 0 && (
        <span className={styles.detail}>
          {over
            ? `${n(kcal - goal)} over`
            : kcal >= goal * 0.95
              ? "On target"
              : `${n(goal - kcal)} left`}
        </span>
      )}
      {openSlots !== undefined && target !== undefined && (
        <span className={styles.detail}>{openSlots} free</span>
      )}
    </button>
  );
}
