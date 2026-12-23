import { type MealEntry, MealType } from "@nutrigo/shared";
import { type CSSProperties, useState } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import {
  type Day,
  type Meal,
  MEAL_NAMES,
  quantityOf,
  quantityText,
  sum,
} from "../shared/day.ts";
import { whose } from "../shared/dates.ts";
import styles from "./Diary.module.css";
import { MenuButton } from "../shared/MenuButton.tsx";
import { Rich } from "../shared/Rich.tsx";
import type { DayBefore } from "./TodayPage.tsx";

/** What the diary can ask the page to do. */
export type DiaryActions = {
  onAdd: (slot?: MealType) => void;
  /** Copies this meal from the day before. */
  onCopyBefore: (slot: MealType) => void;
  onEat: (entries: MealEntry[]) => void;
  onUneat: (entry: MealEntry) => void;
  onEdit: (entry: MealEntry) => void;
  onDuplicate: (entry: MealEntry) => void;
  onMove: (entry: MealEntry, slot: MealType) => void;
  onRemove: (entry: MealEntry) => void;
  onClear: (slot: MealType) => void;
  /** The meal under the mouse or the keyboard focus, null when leaving. */
  onFocusMeal: (slot: MealType | null) => void;
};

type Props = DiaryActions & {
  day: Day;
  /** A day to come: nothing can be marked eaten. */
  future: boolean;
  nextMeal?: MealType;
  before: DayBefore;
  date: string;
  today: string;
  /** The way to slide in after a change of day; 0 on the first one. */
  way: -1 | 0 | 1;
  saving: boolean;
  /** How the last change touched an entry, to animate its row. */
  touched: (id: number) => "new" | "eaten" | null;
};

export function Diary({
  day,
  future,
  nextMeal,
  before,
  date,
  today,
  way,
  saving,
  touched,
  ...actions
}: Props) {
  const number = useNumber();
  const { entries, eaten, planned } = day;
  const kcal = (n: number) => number(Math.round(n));
  const summary = [
    `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`,
    !future && `${kcal(eaten.kcal)} kcal eaten`,
    planned.kcal > 0 && `${kcal(planned.kcal)} kcal planned`,
  ].filter(Boolean);
  return (
    <section className={styles.diary} aria-labelledby="diary-title">
      <div className={ui.sectionHead}>
        <div>
          <h2 className={ui.sectionTitle} id="diary-title">
            Food diary
          </h2>
          <p className={ui.sectionSub}>{summary.join(" · ")}</p>
        </div>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
          onClick={() => actions.onAdd()}
        >
          <Icon name="add" />
          Add food
        </button>
      </div>
      <div
        key={date}
        className={`${styles.meals} ${way ? styles.isSliding : styles.isBoot}`}
        style={{ "--way": way } as CSSProperties}
        onMouseLeave={() => actions.onFocusMeal(null)}
        onBlur={() => actions.onFocusMeal(null)}
      >
        {day.meals.map((meal, i) => (
          <MealCard
            key={meal.slot}
            meal={meal}
            future={future}
            next={meal.slot === nextMeal}
            before={before.meals[i]!.entries}
            whose={whose(before.date, today)}
            saving={saving}
            touched={touched}
            {...actions}
          />
        ))}
      </div>
    </section>
  );
}

const MEAL_COLOURS: Record<MealType, string | undefined> = {
  breakfast: "", // the default green
  lunch: styles.mealLunch,
  snack: styles.mealSnack,
  dinner: styles.mealDinner,
};

const MEAL_DOTS: Record<MealType, string> = {
  breakfast: "var(--kcal)",
  lunch: "var(--carbs)",
  snack: "var(--fat)",
  dinner: "var(--protein)",
};

type MealCardProps = DiaryActions & {
  touched: Props["touched"];
  meal: Meal;
  future: boolean;
  next: boolean;
  /** The same meal on the day before, and that day: "yesterday’s". */
  before: MealEntry[];
  whose: string;
  saving: boolean;
};

function MealCard({
  meal,
  future,
  next,
  before,
  whose,
  saving,
  touched,
  ...actions
}: MealCardProps) {
  const number = useNumber();
  const { slot, entries, eaten, planned } = meal;
  const name = MEAL_NAMES[slot];
  const toEat = entries.filter((e) => !e.eatenAt);
  const details = [
    entries.length
      ? `${entries.length} item${entries.length > 1 ? "s" : ""}`
      : "Nothing yet",
    !future &&
      toEat.length > 0 &&
      toEat.length < entries.length &&
      `${toEat.length} planned`,
  ].filter(Boolean);
  return (
    <section
      className={`${styles.meal} ${MEAL_COLOURS[slot]}`}
      aria-labelledby={`meal-${slot}`}
      onMouseEnter={() => actions.onFocusMeal(slot)}
      onFocus={() => actions.onFocusMeal(slot)}
    >
      <header className={styles.mealHead}>
        <span className={styles.mealIcon} aria-hidden="true">
          <Icon name={slot} />
        </span>
        <div className={styles.mealTitle}>
          <h3 id={`meal-${slot}`}>
            {name}
            {next && (
              <>
                {" "}
                <span className={`${ui.pill} ${ui.pillNext}`}>Next meal</span>
              </>
            )}
          </h3>
          <p>{details.join(" · ")}</p>
        </div>
        <EnergySplit meal={meal} />
        <div className={styles.mealKcal}>
          <b>{number(Math.round(future ? planned.kcal : eaten.kcal))}</b>
          <span>kcal</span>
          {!future && planned.kcal > 0 && (
            <small>+{number(Math.round(planned.kcal))} planned</small>
          )}
        </div>
        <button
          type="button"
          className={ui.iconBtn}
          aria-label={`Add food to ${name}`}
          onClick={() => actions.onAdd(slot)}
        >
          <Icon name="add" />
        </button>
        <MenuButton
          className={ui.iconBtn}
          label={`More actions for ${name}`}
          items={[
            {
              label: `Add to ${name.toLowerCase()}`,
              icon: "add",
              run: () => actions.onAdd(slot),
            },
            {
              label: `Copy ${whose} ${name.toLowerCase()}`,
              icon: "repeat",
              hint: before.length
                ? `${before.length} · ${number(Math.round(sum(before).kcal))} kcal`
                : "empty",
              disabled: !before.length || saving,
              run: () => actions.onCopyBefore(slot),
            },
            {
              label: "Mark all eaten",
              icon: "check",
              hint: toEat.length ? `${toEat.length} planned` : "",
              disabled: !toEat.length || future || saving,
              run: () => actions.onEat(toEat),
            },
            {
              label: `Clear ${name.toLowerCase()}`,
              icon: "trash",
              danger: true,
              disabled: !entries.length || saving,
              run: () => actions.onClear(slot),
            },
          ]}
        >
          <Icon name="more" />
        </MenuButton>
      </header>
      {entries.length > 0 ? (
        <ul className={styles.entries}>
          {entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              future={future}
              next={next}
              touched={touched(entry.id)}
              {...actions}
            />
          ))}
        </ul>
      ) : (
        <EmptyMeal
          slot={slot}
          before={before}
          whose={whose}
          saving={saving}
          {...actions}
        />
      )}
      {!future && toEat.length > 1 && (
        <div className={styles.mealFoot}>
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => actions.onEat(toEat)}
          >
            <Icon name="check" />
            Mark all {toEat.length} eaten
          </button>
        </div>
      )}
    </section>
  );
}

/** The share of energy from carbs, protein and fat (4, 4 and 9 kcal per gram). */
function EnergySplit({ meal: { eaten, planned } }: { meal: Meal }) {
  const parts = [
    { style: styles.splitC, kcal: (eaten.carbs + planned.carbs) * 4 },
    { style: styles.splitP, kcal: (eaten.protein + planned.protein) * 4 },
    { style: styles.splitF, kcal: (eaten.fat + planned.fat) * 9 },
  ];
  const total = parts.reduce((sum, part) => sum + part.kcal, 0);
  if (!total) return <span className={`${styles.split} ${styles.isEmpty}`} />;
  return (
    <span className={styles.split} aria-hidden="true">
      {parts.map(({ style, kcal }) => (
        <i
          key={style}
          className={style}
          style={{ flexBasis: `${(kcal / total) * 100}%` }}
        />
      ))}
    </span>
  );
}

type EntryRowProps = DiaryActions & {
  entry: MealEntry;
  future: boolean;
  next: boolean;
  touched: "new" | "eaten" | null;
};

function EntryRow({ entry, future, next, touched, ...actions }: EntryRowProps) {
  const number = useNumber();
  const [removing, setRemoving] = useState(false);
  const { recipeName: name, nutrition } = entry;
  const planned = !entry.eatenAt;
  const amount = quantityOf(entry);
  const quantity = quantityText(entry, amount, number);
  const kcal = number(Math.round(nutrition.kcal * amount));
  const act = (icon: IconName, label: string, run: () => void) => (
    <button
      type="button"
      className={`${styles.act} ${icon === "trash" ? styles.actDanger : ""}`}
      aria-label={label}
      title={label}
      onClick={run}
    >
      <Icon name={icon} />
    </button>
  );

  if (removing)
    return (
      <li className={styles.entry}>
        <ConfirmRemoval
          what={`**${name}** · ${quantity} from ${MEAL_NAMES[entry.slot]}`}
          onCancel={() => setRemoving(false)}
          onRemove={() => actions.onRemove(entry)}
        />
      </li>
    );
  return (
    <li
      className={[
        styles.entry,
        planned && styles.isPlanned,
        planned && next && styles.isNext,
        touched === "new" && styles.isNew,
        touched === "eaten" && !planned && styles.isEatenNow,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={styles.entryRow}>
        <div className={styles.entryCell}>
          <button
            type="button"
            className={styles.entryMain}
            onClick={() => actions.onEdit(entry)}
          >
            <FoodThumb category={entry.category} />
            <span className={styles.entryText} aria-hidden="true">
              <span className={styles.entryName}>{name}</span>
              <span className={styles.entryMeta}>
                {planned && (
                  <span
                    className={`${ui.pill} ${ui.pillPlanned} ${styles.planned}`}
                  >
                    Planned
                  </span>
                )}
                <span className={styles.entryQtyi}>{quantity} · </span>
                <Grams style={styles.mmC} value={nutrition.carbs * amount} />
                <Grams style={styles.mmP} value={nutrition.protein * amount} />
                <Grams style={styles.mmF} value={nutrition.fat * amount} /> g
              </span>
            </span>
            <span className={styles.entryQty} aria-hidden="true">
              {quantity}
            </span>
            <span className={styles.entryKcal} aria-hidden="true">
              <b>{kcal}</b>
              <span>kcal</span>
            </span>
            <span className={ui.srOnly}>
              {name}, {quantity}, {kcal} kcal{planned && ", planned"}. Edit
            </span>
          </button>
          <div className={styles.entryActs}>
            {!planned &&
              act("undo", `Mark ${name} not eaten`, () =>
                actions.onUneat(entry),
              )}
            {act("edit", `Edit ${name}`, () => actions.onEdit(entry))}
            {act("copy", `Duplicate ${name}`, () => actions.onDuplicate(entry))}
            <MenuButton
              className={styles.act}
              label={`Move ${name} to another meal`}
              title="Move to"
              items={MealType.options
                .filter((slot) => slot !== entry.slot)
                .map((slot) => ({
                  label: MEAL_NAMES[slot],
                  dot: MEAL_DOTS[slot],
                  run: () => actions.onMove(entry, slot),
                }))}
            >
              <Icon name="move" />
            </MenuButton>
            {act("trash", `Delete ${name}`, () => setRemoving(true))}
          </div>
        </div>
        {planned && (
          <button
            type="button"
            className={styles.markBtn}
            aria-label={`Mark eaten: ${name}`}
            disabled={future}
            onClick={() => actions.onEat([entry])}
          >
            <span className={styles.tick}>
              <Icon name="check" />
            </span>
            Mark eaten
          </button>
        )}
      </div>
    </li>
  );
}

type ConfirmRemovalProps = {
  /** With **bold** parts. */
  what: string;
  onCancel: () => void;
  onRemove: () => void;
};

const ConfirmRemoval = ({ what, onCancel, onRemove }: ConfirmRemovalProps) => (
  <div
    className={styles.entryConfirm}
    role="group"
    aria-label="Confirm removal"
    onKeyDown={(event) => event.key === "Escape" && onCancel()}
  >
    <Icon name="trash" />
    <span>
      Remove <Rich text={what} />?
    </span>
    <button
      type="button"
      className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
      onClick={onCancel}
    >
      Cancel
    </button>
    <button
      type="button"
      autoFocus
      className={`${ui.btn} ${ui.btnSm} ${ui.btnDanger}`}
      onClick={(event) => {
        // The row goes away: the keyboard stays in the meal.
        event.currentTarget
          .closest("section")
          ?.querySelector<HTMLElement>("header button")
          ?.focus();
        onRemove();
      }}
    >
      Remove
    </button>
  </div>
);

const Grams = ({ style, value }: { style?: string; value: number }) => (
  <span className={`${styles.mm} ${style}`}>
    {value > 0 && value < 1 ? "<1" : Math.round(value)}
  </span>
);

const EMPTY: Record<MealType, [title: string, text: string]> = {
  breakfast: ["No breakfast logged", "Add it, or repeat yesterday’s."],
  lunch: ["No lunch logged", "Add what you ate, or copy yesterday’s lunch."],
  snack: ["No snacks yet", "An apple or a skyr keeps you going until dinner."],
  dinner: [
    "Nothing for dinner yet",
    "No recipe planned tonight. Add one, or copy yesterday’s.",
  ],
};

type EmptyMealProps = Pick<DiaryActions, "onAdd" | "onCopyBefore"> &
  Pick<MealCardProps, "before" | "whose" | "saving"> & { slot: MealType };

function EmptyMeal({
  slot,
  before,
  whose,
  saving,
  onAdd,
  onCopyBefore,
}: EmptyMealProps) {
  const number = useNumber();
  const [title, text] = EMPTY[slot];
  return (
    <div className={styles.empty}>
      <svg
        className={styles.emptyArt}
        viewBox="0 0 76 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <ellipse className={styles.a} cx="38" cy="40" rx="30" ry="20" />
        <path className={styles.b} d="M10 34h56a28 22 0 0 1-56 0z" />
        <path d="M30 24c0-4 3-4.5 3-8.5M42 24c0-4 3-4.5 3-8.5M28 60h20" />
      </svg>
      <div>
        <p className={styles.emptyTitle}>{title}</p>
        <p className={styles.emptyText}>{text}</p>
        <div className={styles.emptyActs}>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnSoft} ${ui.btnSm}`}
            onClick={() => onAdd(slot)}
          >
            <Icon name="add" />
            Add to {MEAL_NAMES[slot].toLowerCase()}
          </button>
          {before.length > 0 && (
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
              disabled={saving}
              onClick={() => onCopyBefore(slot)}
            >
              <Icon name="repeat" />
              Copy {whose} · {before.length} item{before.length > 1 && "s"},{" "}
              {number(Math.round(sum(before).kcal))} kcal
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
