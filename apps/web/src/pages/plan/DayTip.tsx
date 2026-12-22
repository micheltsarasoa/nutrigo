import type { SuggestedMeal, Targets } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { fullDate } from "../shared/dates.ts";
import { MEAL_NAMES, percent } from "../shared/day.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { dayAdvice } from "./advice.ts";
import styles from "./DayTip.module.css";
import { dayStatus, type WeekDay } from "./week.ts";

const BADGE = {
  on: { text: "On target", className: styles.pillEaten },
  over: { text: "▲ Over", className: ui.pillNext },
  under: { text: "Room left", className: styles.pillPlan },
};
const MACROS = [
  { key: "carbs", label: "Carbs" },
  { key: "protein", label: "Protein" },
  { key: "fat", label: "Fat" },
] as const;

type Props = {
  day: WeekDay;
  today: string;
  targets: Targets;
  gaps: SuggestedMeal[];
};

/** A day in detail, under its header while it is pointed at. The browser places it. */
export function DayTip({ day, today, targets, gaps }: Props) {
  const number = useNumber();
  const { date, total, meals } = day;
  const kcal = Math.round(total.kcal);
  const status = dayStatus(total.kcal, targets.kcal);
  const badge = status !== "empty" && BADGE[status];
  return (
    <div
      ref={(node) => node?.showPopover?.()}
      popover="manual"
      role="tooltip"
      className={`${ui.page} ${styles.tip}`}
    >
      <div className={styles.tipHead}>
        <b>
          {fullDate(date)}
          {date === today && " · Today"}
        </b>
        {badge && (
          <span className={`${ui.pill} ${badge.className}`}>{badge.text}</span>
        )}
      </div>
      <div className={styles.tipK}>
        <b>{number(kcal)}</b>
        <span>
          / {number(targets.kcal)} kcal · {percent(kcal, targets.kcal)}
        </span>
      </div>
      {MACROS.map(({ key, label }) => {
        const goal = targets[key];
        const grams = number(Math.round(total[key]));
        return (
          <div
            key={key}
            className={styles.tipM}
            style={{ "--c": `var(--${key})` } as CSSProperties}
          >
            <span>{label}</span>
            <i>
              <s
                style={{
                  width: goal
                    ? `${Math.min((total[key] / goal) * 100, 100)}%`
                    : 0,
                }}
              />
            </i>
            <em>{goal ? `${grams} / ${goal} g` : `${grams} g`}</em>
          </div>
        );
      })}
      <div className={styles.tipSlots}>
        {meals.map((meal) => (
          <span key={meal.slot} className={MEAL_COLOUR[meal.slot]}>
            {MEAL_NAMES[meal.slot]}
            <b>{meal.entries.length ? number(Math.round(meal.kcal)) : "–"}</b>
          </span>
        ))}
      </div>
      <p className={styles.tipIns}>
        <Icon name="spark" />
        <span>{dayAdvice(day, targets, { today, gaps, number })}</span>
      </p>
    </div>
  );
}
