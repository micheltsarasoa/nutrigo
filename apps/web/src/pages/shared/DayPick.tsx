import type { ReactNode } from "react";
import { useNumber } from "../../locale.tsx";
import { longWeekday, weekday } from "./dates.ts";
import styles from "./DayPick.module.css";
import form from "./Dialog.module.css";
import { dayStatus, type WeekDay } from "./week.ts";

type LandingProps = { date: string; kcal: number; goal: number };

/** "Friday lands on target." */
export function Landing({ date, kcal, goal }: LandingProps) {
  const number = useNumber();
  const off = number(Math.round(Math.abs(kcal - goal)));
  const status = dayStatus(kcal, goal);
  return (
    <>
      {longWeekday(date)}{" "}
      {status === "on" ? (
        <b>lands on target</b>
      ) : status === "over" ? (
        <b className={form.isOver}>goes ▲ {off} kcal over</b>
      ) : (
        <b>still has {off} kcal left</b>
      )}
      .
    </>
  );
}

type DayPickProps = {
  /** Above the days, instead of the word "Day". */
  head?: ReactNode;
  week: WeekDay[];
  kcalOf: (day: WeekDay) => number;
  goal: number | undefined;
  today: string;
  date: string;
  onDate: (date: string) => void;
};

/** The seven days, each with how full it is. */
export function DayPick({
  head,
  week,
  kcalOf,
  goal,
  today,
  date,
  onDate,
}: DayPickProps) {
  const number = useNumber();
  return (
    <fieldset className={form.fs} aria-label="Day">
      {head ?? <legend className={form.lbl}>Day</legend>}
      <div className={styles.daypick}>
        {week.map((day) => {
          const kcal = kcalOf(day);
          const over = goal && dayStatus(kcal, goal) === "over";
          return (
            <div key={day.date}>
              <input
                type="radio"
                name="day"
                id={`day-opt-${day.date}`}
                checked={day.date === date}
                onChange={() => onDate(day.date)}
              />
              <label
                htmlFor={`day-opt-${day.date}`}
                className={day.date === today ? styles.isToday : ""}
                title={`${number(Math.round(kcal))} kcal planned`}
              >
                {weekday(day.date)} <b>{Number(day.date.slice(-2))}</b>
                {goal && (
                  <s>
                    <i
                      className={over ? styles.isOver : ""}
                      style={{
                        width: `${Math.min((kcal / goal) * 100, 100)}%`,
                      }}
                    />
                  </s>
                )}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
