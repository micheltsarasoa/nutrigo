import { type MealEntry, MealType } from "@nutrigo/shared";
import { type CSSProperties, type DragEvent, Fragment } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { shortDate } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import styles from "./Board.module.css";
import { MEAL_DRAG, RECIPE_DRAG } from "./drag.ts";
import { MealCard } from "./MealCard.tsx";
import { dayStatus, type WeekDay } from "./week.ts";

type Props = {
  week: WeekDay[];
  /** "W43" */
  weekName: string;
  today: string;
  /** Undefined: no goal is saved, so there is nothing to compare with. */
  goal: number | undefined;
  /** The recipe being placed: every slot takes it. */
  placing: string | undefined;
  onAdd: (date: string, slot: MealType | null) => void;
  onOpen: (entry: MealEntry) => void;
  onDropMeal: (id: number, date: string, slot: MealType, copy: boolean) => void;
  onDropRecipe: (id: number, date: string, slot: MealType) => void;
};

/** The week: one column per day, one row per meal. */
export function Board({ week, weekName, today, goal, placing, ...on }: Props) {
  const when = (date: string) =>
    date === today ? styles.isToday : date < today ? styles.isPast : "";

  function drop(event: DragEvent, date: string, slot: MealType) {
    event.preventDefault();
    const meal = event.dataTransfer.getData(MEAL_DRAG);
    const recipe = event.dataTransfer.getData(RECIPE_DRAG);
    if (meal) on.onDropMeal(Number(meal), date, slot, event.altKey);
    else if (recipe) on.onDropRecipe(Number(recipe), date, slot);
  }

  return (
    <div className={styles.boardWrap}>
      <div
        className={`${styles.board} ${placing ? styles.isPlacing : ""}`}
        role="group"
        aria-label="Meals for the week"
      >
        <div className={styles.corner} aria-hidden="true">
          <span>{weekName}</span>
          <span>Meals</span>
        </div>
        {week.map((day) => (
          <DayHead
            key={day.date}
            day={day}
            today={today}
            goal={goal}
            className={when(day.date)}
            onAdd={() => on.onAdd(day.date, null)}
          />
        ))}
        {MealType.options.map((slot, row) => (
          <Fragment key={slot}>
            <SlotLabel slot={slot} row={row} week={week} today={today} />
            {week.map(({ date, meals }) => {
              const { entries } = meals[row]!;
              return (
                <div
                  key={date}
                  className={`${styles.cell} ${MEAL_COLOUR[slot]} ${when(date)} ${entries.length ? "" : styles.isEmpty}`}
                  onDragOver={(event) => {
                    const { types } = event.dataTransfer;
                    if (
                      types.includes(MEAL_DRAG) ||
                      types.includes(RECIPE_DRAG)
                    )
                      event.preventDefault();
                  }}
                  onDrop={(event) => drop(event, date, slot)}
                >
                  {entries.map((entry) => (
                    <MealCard
                      key={entry.id}
                      entry={entry}
                      onOpen={() => on.onOpen(entry)}
                    />
                  ))}
                  <AddSlot
                    date={date}
                    slot={slot}
                    empty={!entries.length}
                    past={date < today}
                    placing={placing}
                    onClick={() => on.onAdd(date, slot)}
                  />
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

type DayHeadProps = {
  day: WeekDay;
  today: string;
  goal: number | undefined;
  className: string | undefined;
  onAdd: () => void;
};

/** A day's kcal, with a gauge of ten segments up to the goal and two above it. */
function DayHead({ day, today, goal, className, onAdd }: DayHeadProps) {
  const number = useNumber();
  const { date, entries, total } = day;
  const isToday = date === today;
  const [weekday, dayOfMonth] = shortDate(date).split(" ");
  const kcal = Math.round(total.kcal);
  const allEaten =
    date <= today && entries.length > 0 && entries.every((e) => e.eatenAt);
  const segment = (i: number) => (
    <i
      key={i}
      className={i < 10 ? "" : styles.ov}
      style={
        {
          "--j": i,
          "--f": Math.min(Math.max(total.kcal / goal! / 0.1 - i, 0), 1),
        } as CSSProperties
      }
    />
  );
  return (
    <div id={`day-${date}`} className={`${styles.dh} ${className}`}>
      <div className={styles.dhTop}>
        <button
          type="button"
          className={styles.dhDay}
          aria-current={isToday ? "date" : undefined}
          aria-label={`${isToday ? "Today" : weekday} ${dayOfMonth}: add a meal`}
          onClick={onAdd}
        >
          <span className={styles.dhDow}>{isToday ? "Today" : weekday}</span>{" "}
          <span className={styles.dhNum}>{dayOfMonth}</span>
        </button>
        {allEaten && (
          <span className={styles.dhEaten} title="All eaten">
            <Icon name="check" />
            <span className={ui.srOnly}>All eaten</span>
          </span>
        )}
        <button
          type="button"
          className={`${ui.iconBtn} ${styles.dhMore}`}
          aria-label={`Actions for ${shortDate(date)}`}
        >
          <Icon name="more" />
        </button>
      </div>
      <div className={styles.dhK}>
        <b>{number(kcal)}</b>
        <span>{goal ? `/ ${number(goal)}` : "kcal"}</span>
      </div>
      {goal && (
        <>
          <div className={styles.fuel} aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => segment(i))}
            <b />
            {segment(10)}
            {segment(11)}
          </div>
          <DayStatusText kcal={kcal} goal={goal} past={date < today} />
        </>
      )}
    </div>
  );
}

type DayStatusProps = { kcal: number; goal: number; past: boolean };

function DayStatusText({ kcal, goal, past }: DayStatusProps) {
  const number = useNumber();
  switch (dayStatus(kcal, goal)) {
    case "empty":
      return (
        <p className={styles.dhSt}>
          {past ? "Nothing logged" : "Nothing planned"}
        </p>
      );
    case "under":
      return <p className={styles.dhSt}>{number(goal - kcal)} kcal left</p>;
    case "on":
      return (
        <p className={`${styles.dhSt} ${styles.isOn}`}>
          <Icon name="check" />
          On target
        </p>
      );
    case "over":
      return (
        <p className={`${styles.dhSt} ${styles.isOver}`}>
          ▲ {number(kcal - goal)} over
        </p>
      );
  }
}

type SlotLabelProps = {
  slot: MealType;
  row: number;
  week: WeekDay[];
  today: string;
};

/** The meal's name, its average kcal, and today's. */
function SlotLabel({ slot, row, week, today }: SlotLabelProps) {
  const number = useNumber();
  const planned = week
    .map((day) => day.meals[row]!)
    .filter((m) => m.entries.length);
  const average =
    planned.reduce((sum, meal) => sum + meal.kcal, 0) / planned.length;
  const now = week.find((day) => day.date === today);
  return (
    <div className={`${styles.slotlbl} ${MEAL_COLOUR[slot]}`}>
      <span className={styles.slotlblIc} aria-hidden="true">
        <Icon name={slot} />
      </span>
      <b>{MEAL_NAMES[slot]}</b>
      <span>
        {planned.length ? (
          <>
            avg <em>{number(Math.round(average))}</em> kcal
          </>
        ) : (
          "not planned"
        )}
      </span>
      {now && (
        <span>
          {shortDate(today).slice(0, 3)}{" "}
          <em>{number(Math.round(now.meals[row]!.kcal))}</em>
        </span>
      )}
    </div>
  );
}

type AddSlotProps = {
  date: string;
  slot: MealType;
  empty: boolean;
  past: boolean;
  placing: string | undefined;
  onClick: () => void;
};

function AddSlot({ date, slot, empty, past, placing, onClick }: AddSlotProps) {
  const meal = MEAL_NAMES[slot].toLowerCase();
  const label = placing
    ? `Place ${placing} in ${meal}`
    : empty
      ? `Add ${meal}`
      : `Add more to ${meal}`;
  return (
    <button type="button" className={styles.addSlot} onClick={onClick}>
      <span className={ui.srOnly}>
        {label} on {shortDate(date)}
      </span>
      <Icon name={empty && !placing ? slot : "add"} />
      <span aria-hidden="true">
        {placing
          ? "Place here"
          : !empty
            ? "Add"
            : past
              ? "Nothing logged"
              : `Add ${meal}`}
      </span>
    </button>
  );
}
