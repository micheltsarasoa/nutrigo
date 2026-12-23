import type { SuggestedMeal, Targets } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { fullDate } from "../shared/dates.ts";
import { MEAL_NAMES, percent } from "../shared/day.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import tip from "../shared/Tip.module.css";
import { TipMacros } from "../shared/Tip.tsx";
import { dayAdvice } from "./advice.ts";
import styles from "./DayTip.module.css";
import { dayStatus, type WeekDay } from "../shared/week.ts";

const BADGE = {
  on: { text: "On target", className: styles.pillEaten },
  over: { text: "▲ Over", className: ui.pillNext },
  under: { text: "Room left", className: styles.pillPlan },
};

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
      className={`${ui.page} ${tip.tip} ${styles.dayTip}`}
    >
      <div className={tip.tipHead}>
        <b>
          {fullDate(date)}
          {date === today && " · Today"}
        </b>
        {badge && (
          <span className={`${ui.pill} ${badge.className}`}>{badge.text}</span>
        )}
      </div>
      <div className={tip.tipK}>
        <b>{number(kcal)}</b>
        <span>
          / {number(targets.kcal)} kcal · {percent(kcal, targets.kcal)}
        </span>
      </div>
      <TipMacros
        nutrition={total}
        targets={targets}
        text={(grams, goal) =>
          `${number(Math.round(grams))}${goal ? ` / ${goal}` : ""} g`
        }
      />
      <div className={styles.tipSlots}>
        {meals.map((meal) => (
          <span key={meal.slot} className={MEAL_COLOUR[meal.slot]}>
            {MEAL_NAMES[meal.slot]}
            <b>{meal.entries.length ? number(Math.round(meal.kcal)) : "–"}</b>
          </span>
        ))}
      </div>
      <p className={tip.tipIns}>
        <Icon name="spark" />
        <span>{dayAdvice(day, targets, { today, gaps, number })}</span>
      </p>
    </div>
  );
}
