import type { MealEntry, MealType } from "@nutrigo/shared";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { type Day, type Meal, MEAL_NAMES, quantityOf } from "./day.ts";
import styles from "./Diary.module.css";

/** What the diary can ask the page to do. */
export type DiaryActions = {
  onAdd: (slot?: MealType) => void;
  onEat: (entries: MealEntry[]) => void;
  onUneat: (entry: MealEntry) => void;
  onEdit: (entry: MealEntry) => void;
  onDuplicate: (entry: MealEntry) => void;
  /** The meal under the mouse or the keyboard focus, null when leaving. */
  onFocusMeal: (slot: MealType | null) => void;
};

type Props = DiaryActions & {
  day: Day;
  /** A day to come: nothing can be marked eaten. */
  future: boolean;
  nextMeal?: MealType;
};

export function Diary({ day, future, nextMeal, ...actions }: Props) {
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
        className={styles.meals}
        onMouseLeave={() => actions.onFocusMeal(null)}
        onBlur={() => actions.onFocusMeal(null)}
      >
        {day.meals.map((meal) => (
          <MealCard
            key={meal.slot}
            meal={meal}
            future={future}
            next={meal.slot === nextMeal}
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

type MealCardProps = DiaryActions & {
  meal: Meal;
  future: boolean;
  next: boolean;
};

function MealCard({ meal, future, next, ...actions }: MealCardProps) {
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
        {/* Step 4 opens the meal's menu. */}
        <button
          type="button"
          className={ui.iconBtn}
          aria-label={`More actions for ${name}`}
        >
          <Icon name="more" />
        </button>
      </header>
      {entries.length > 0 ? (
        <ul className={styles.entries}>
          {entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              future={future}
              next={next}
              {...actions}
            />
          ))}
        </ul>
      ) : (
        <EmptyMeal slot={slot} onAdd={() => actions.onAdd(slot)} />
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
};

function EntryRow({ entry, future, next, ...actions }: EntryRowProps) {
  const number = useNumber();
  const { recipeName: name, nutrition } = entry;
  const planned = !entry.eatenAt;
  const amount = quantityOf(entry);
  const quantity = entry.ingredientId
    ? `${number(amount)} g`
    : `${amount} serv.`;
  const kcal = number(Math.round(nutrition.kcal * amount));
  const buttons: { icon: IconName; label: string; run: () => void }[] = [
    {
      icon: "edit",
      label: `Edit ${name}`,
      run: () => actions.onEdit(entry),
    },
    {
      icon: "copy",
      label: `Duplicate ${name}`,
      run: () => actions.onDuplicate(entry),
    },
    // Until step 4, moving and deleting happen in the edit dialog.
    {
      icon: "move",
      label: `Move ${name} to another meal`,
      run: () => actions.onEdit(entry),
    },
    {
      icon: "trash",
      label: `Delete ${name}`,
      run: () => actions.onEdit(entry),
    },
  ];
  if (!planned)
    buttons.unshift({
      icon: "undo",
      label: `Mark ${name} not eaten`,
      run: () => actions.onUneat(entry),
    });
  return (
    <li
      className={[
        styles.entry,
        planned && styles.isPlanned,
        planned && next && styles.isNext,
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
            {buttons.map(({ icon, label, run }) => (
              <button
                key={label}
                type="button"
                className={`${styles.act} ${icon === "trash" ? styles.actDanger : ""}`}
                aria-label={label}
                title={label}
                onClick={run}
              >
                <Icon name={icon} />
              </button>
            ))}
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

function EmptyMeal({ slot, onAdd }: { slot: MealType; onAdd: () => void }) {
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
            onClick={onAdd}
          >
            <Icon name="add" />
            Add to {MEAL_NAMES[slot].toLowerCase()}
          </button>
          {/* Step 3 copies yesterday's meal. */}
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
          >
            <Icon name="repeat" />
            Copy yesterday’s
          </button>
        </div>
      </div>
    </div>
  );
}
