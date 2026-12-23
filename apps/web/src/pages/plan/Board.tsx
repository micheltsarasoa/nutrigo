import {
  type MealEntry,
  MealType,
  type SuggestedMeal,
  type Targets,
} from "@nutrigo/shared";
import { type CSSProperties, type DragEvent, Fragment, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { Count } from "../shared/Count.tsx";
import { shortDate, weekday } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { type Menu, MenuButton } from "../shared/MenuButton.tsx";
import styles from "./Board.module.css";
import type { Spot } from "./changes.ts";
import { DayTip } from "./DayTip.tsx";
import tip from "./DayTip.module.css";
import { MEAL_DRAG, RECIPE_DRAG } from "./drag.ts";
import { ConfirmRemoval, MealCard } from "./MealCard.tsx";
import { cardMenu, dayMenu, type MenuContext } from "./menus.ts";
import { SuggestionCard } from "./SuggestionCard.tsx";
import { dayStatus, type WeekDay } from "../shared/week.ts";

type Props = {
  week: WeekDay[];
  /** "W43" */
  weekName: string;
  /** Slides in from the right (1) or the left (-1) when the week changes. */
  way: -1 | 0 | 1;
  /** Null: no goal is saved, so there is nothing to compare with. */
  targets: Targets | null;
  gaps: SuggestedMeal[];
  /** Shown as dashed cards, to accept or skip. */
  suggested: SuggestedMeal[];
  drawingOf: (recipeId: number) => string | null | undefined;
  /** The recipe being placed: every slot takes it. */
  placing: string | undefined;
  /** The meal that asks before it goes. */
  removing: number | null;
  compact: boolean;
  touched: ReadonlySet<number>;
  /** The day under the mouse, here or in the green card. */
  pointed: string | null;
  menus: MenuContext;
  onPoint: (date: string | null) => void;
  onAdd: (date: string, slot?: MealType) => void;
  onKeep: () => void;
  onRemove: (entry: MealEntry) => void;
  onDrop: (what: Dragged, spot: Spot, beforeId: number | null) => void;
  onAccept: (meal: SuggestedMeal) => void;
  onSkip: (meal: SuggestedMeal) => void;
};

/** A meal of the board, moved or copied, or a recipe of the drawer. */
export type Dragged = { mealId: number; copy: boolean } | { recipeId: number };

/** The week: one column per day, one row per meal. */
export function Board({
  week,
  weekName,
  way,
  targets,
  gaps,
  suggested,
  placing,
  compact,
  touched,
  pointed,
  menus,
  ...on
}: Props) {
  const { today, planner } = menus;
  const [dragged, setDragged] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const dayClass = (date: string) =>
    [
      date === today ? styles.isToday : date < today && styles.isPast,
      date === pointed && styles.isHl,
    ]
      .filter(Boolean)
      .join(" ");

  /** Where it would land: above the first card whose middle is under the mouse. */
  function onDragOver(event: DragEvent<HTMLDivElement>, spot: Spot) {
    const { types } = event.dataTransfer;
    const isRecipe = types.includes(RECIPE_DRAG);
    if (!isRecipe && !types.includes(MEAL_DRAG)) return;
    event.preventDefault();
    const copy = event.altKey;
    event.dataTransfer.dropEffect = isRecipe || copy ? "copy" : "move";
    const below = [...event.currentTarget.querySelectorAll("[data-entry]")]
      .filter((card) => card.getAttribute("data-entry") !== String(dragged))
      .find((card) => {
        const { top, height } = card.getBoundingClientRect();
        return event.clientY < top + height / 2;
      });
    const next: Drop = {
      ...spot,
      beforeId: below ? Number(below.getAttribute("data-entry")) : null,
      label: isRecipe ? "+ Add" : copy ? "+ Copy" : "Move here",
    };
    // It fires all the time: only a change is worth a render.
    if (JSON.stringify(next) !== JSON.stringify(drop)) setDrop(next);
  }
  function onDrop(event: DragEvent, spot: Spot) {
    event.preventDefault();
    const mealId = Number(event.dataTransfer.getData(MEAL_DRAG));
    const recipeId = Number(event.dataTransfer.getData(RECIPE_DRAG));
    const beforeId = drop?.beforeId ?? null;
    setDrop(null);
    if (mealId) on.onDrop({ mealId, copy: event.altKey }, spot, beforeId);
    else if (recipeId) on.onDrop({ recipeId }, spot, beforeId);
  }

  return (
    <div className={styles.boardWrap}>
      <div
        key={weekName}
        className={[
          styles.board,
          placing && styles.isPlacing,
          (dragged || drop) && styles.isDragging,
          way === 1 && styles.isNext,
          way === -1 && styles.isPrev,
        ]
          .filter(Boolean)
          .join(" ")}
        role="group"
        aria-label="Meals for the week"
        onPointerOver={(event) =>
          on.onPoint(
            (event.target as Element)
              .closest("[data-date]")
              ?.getAttribute("data-date") ?? null,
          )
        }
        onPointerLeave={() => on.onPoint(null)}
        onDragStart={(event) =>
          setDragged(Number(event.dataTransfer.getData(MEAL_DRAG)))
        }
        onDragEnd={() => setDragged(null)}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDrop(null);
        }}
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
            targets={targets}
            gaps={gaps}
            suggestedKcal={suggested
              .filter((meal) => meal.date === day.date)
              .reduce((sum, meal) => sum + meal.kcal, 0)}
            className={dayClass(day.date)}
            menu={dayMenu(day, menus)}
            onAdd={() => on.onAdd(day.date)}
          />
        ))}
        {MealType.options.map((slot, row) => (
          <Fragment key={slot}>
            <SlotLabel
              slot={slot}
              row={row}
              week={week}
              shown={pointed ?? today}
            />
            {week.map(({ date, meals }) => {
              const { entries } = meals[row]!;
              const ideas = suggested.filter(
                (meal) => meal.date === date && meal.slot === slot,
              );
              const here =
                drop?.date === date && drop.slot === slot ? drop : null;
              return (
                <div
                  key={date}
                  className={[
                    styles.cell,
                    MEAL_COLOUR[slot],
                    dayClass(date),
                    compact && styles.isCompact,
                    !entries.length && !ideas.length && styles.isEmpty,
                    here && styles.isDrop,
                    here && !here.beforeId && styles.dropEnd,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-date={date}
                  data-drop={here?.label}
                  onDragOver={(event) => onDragOver(event, { date, slot })}
                  onDrop={(event) => onDrop(event, { date, slot })}
                >
                  {entries.map((entry) =>
                    entry.id === on.removing ? (
                      <ConfirmRemoval
                        key={entry.id}
                        name={entry.recipeName}
                        onKeep={on.onKeep}
                        onRemove={() => on.onRemove(entry)}
                      />
                    ) : (
                      <MealCard
                        key={entry.id}
                        entry={entry}
                        menu={cardMenu(entry, menus)}
                        compact={compact}
                        isNew={touched.has(entry.id)}
                        isDragged={dragged === entry.id}
                        dropBefore={here?.beforeId === entry.id}
                        onEdit={() => menus.onEdit(entry)}
                        onDelete={() => menus.onDelete(entry)}
                      />
                    ),
                  )}
                  {ideas.map((meal) => (
                    <SuggestionCard
                      key={meal.recipeId}
                      meal={meal}
                      drawing={on.drawingOf(meal.recipeId)}
                      compact={compact}
                      saving={planner.saving}
                      isFirst={meal === suggested[0]}
                      onAccept={() => on.onAccept(meal)}
                      onSkip={() => on.onSkip(meal)}
                    />
                  ))}
                  <AddSlot
                    date={date}
                    slot={slot}
                    empty={!entries.length && !ideas.length}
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

type Drop = Spot & { beforeId: number | null; label: string };

type DayHeadProps = {
  day: WeekDay;
  today: string;
  targets: Targets | null;
  gaps: SuggestedMeal[];
  suggestedKcal: number;
  className: string;
  menu: Menu;
  onAdd: () => void;
};

/** A day's kcal, with a gauge of ten segments up to the goal and two above it. */
function DayHead({
  day,
  today,
  targets,
  gaps,
  suggestedKcal,
  className,
  menu,
  onAdd,
}: DayHeadProps) {
  const number = useNumber();
  const [open, setOpen] = useState(false);
  const { date, entries, total } = day;
  const goal = targets?.kcal;
  const isToday = date === today;
  const kcal = Math.round(total.kcal);
  const allEaten =
    date <= today && entries.length > 0 && entries.every((e) => e.eatenAt);
  function segment(i: number) {
    const fill = (value: number) =>
      Math.min(Math.max(value / goal! / 0.1 - i, 0), 1);
    const now = fill(total.kcal);
    const isIdea = now < 0.5 && fill(total.kcal + suggestedKcal) >= 0.5;
    return (
      <i
        key={i}
        className={`${i < 10 ? "" : styles.ov} ${isIdea ? styles.pv : ""}`}
        style={{ "--j": i, "--f": now } as CSSProperties}
      />
    );
  }
  return (
    <div
      id={`day-${date}`}
      className={`${styles.dh} ${className} ${open ? tip.isPointed : ""}`}
      data-date={date}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
    >
      <div className={styles.dhTop}>
        <button
          type="button"
          className={styles.dhDay}
          aria-current={isToday ? "date" : undefined}
          aria-label={`${isToday ? "Today" : weekday(date)} ${Number(date.slice(-2))}: add a meal`}
          onClick={onAdd}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        >
          <span className={styles.dhDow}>
            {isToday ? "Today" : weekday(date)}
          </span>{" "}
          <span className={styles.dhNum}>{Number(date.slice(-2))}</span>
        </button>
        {allEaten && (
          <span className={styles.dhEaten} title="All eaten">
            <Icon name="check" />
            <span className={ui.srOnly}>All eaten</span>
          </span>
        )}
        <MenuButton
          className={`${ui.iconBtn} ${styles.dhMore}`}
          label={`Actions for ${shortDate(date)}`}
          {...menu}
        >
          <Icon name="more" />
        </MenuButton>
      </div>
      <div className={styles.dhK}>
        <b>
          <Count value={kcal} />
        </b>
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
          <DayStatusText
            kcal={kcal}
            goal={goal}
            past={date < today}
            suggestedKcal={suggestedKcal}
          />
        </>
      )}
      {open && targets && (
        <DayTip day={day} today={today} targets={targets} gaps={gaps} />
      )}
    </div>
  );
}

type DayStatusProps = {
  kcal: number;
  goal: number;
  past: boolean;
  suggestedKcal: number;
};

function DayStatusText({ kcal, goal, past, suggestedKcal }: DayStatusProps) {
  const number = useNumber();
  if (suggestedKcal)
    return (
      <p className={styles.dhSt}>
        <Icon name="spark" />→ {number(Math.round(kcal + suggestedKcal))} with
        ideas
      </p>
    );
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
  /** Its kcal on this day are shown too, when it is in the week. */
  shown: string;
};

/** The meal's name, its average kcal, and those of one day. */
function SlotLabel({ slot, row, week, shown }: SlotLabelProps) {
  const number = useNumber();
  const planned = week
    .map((day) => day.meals[row]!)
    .filter((m) => m.entries.length);
  const average =
    planned.reduce((sum, meal) => sum + meal.kcal, 0) / planned.length;
  const one = week.find((day) => day.date === shown);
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
      {one && (
        <span>
          {weekday(shown)} <em>{number(Math.round(one.meals[row]!.kcal))}</em>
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
    <button
      type="button"
      id={`add-${date}-${slot}`}
      className={styles.addSlot}
      onClick={onClick}
    >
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
