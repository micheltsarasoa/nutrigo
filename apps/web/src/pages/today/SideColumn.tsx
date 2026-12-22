import type { MealEntry, MealType, Targets } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { MEAL_NAMES } from "./day.ts";
import { fullDate } from "./dates.ts";
import { DEMO_FREQUENT } from "./demo.ts";
import styles from "./SideColumn.module.css";
import type { WeekDay } from "./TodayPage.tsx";

type Props = {
  date: string;
  today: string;
  week: WeekDay[];
  targets: Targets | null;
  /** The entries of the day before. */
  yesterday: MealEntry[];
  /** Where a quick add goes: the meal of this time of day. */
  slot: MealType;
  onDate: (date: string) => void;
};

export function SideColumn({ yesterday, slot, ...chart }: Props) {
  return (
    <aside className={styles.side} aria-label="Week and quick add">
      <WeekChart {...chart} />
      <section className={styles.card} aria-labelledby="quick-title">
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle} id="quick-title">
            Quick add
          </h2>
          <p className={styles.cardSub}>to {MEAL_NAMES[slot]}</p>
        </div>
        {/* Step 3 connects these buttons. */}
        <div className={styles.quick}>
          <RepeatMeal
            title="Repeat yesterday’s breakfast"
            entries={yesterday.filter((e) => e.slot === "breakfast")}
          />
          <RepeatMeal
            title="Copy yesterday’s lunch"
            entries={yesterday.filter((e) => e.slot === "lunch")}
          />
          <p className={styles.sublbl}>Frequent</p>
          <div className={styles.chips}>
            {DEMO_FREQUENT.map(({ name, quantity, category }) => (
              <button key={name} type="button" className={styles.chip}>
                <FoodThumb category={category} size="xs" />
                {name} <small>{quantity}</small>
              </button>
            ))}
          </div>
        </div>
      </section>
    </aside>
  );
}

const RepeatMeal = ({
  title,
  entries,
}: {
  title: string;
  entries: MealEntry[];
}) => (
  <button type="button" className={styles.qa} disabled={!entries.length}>
    <span className={styles.qaStack}>
      {entries.slice(0, 3).map((e) => (
        <FoodThumb key={e.id} category={e.category} size="sm" />
      ))}
    </span>
    <span className={styles.qaBody}>
      <span className={styles.qaT}>{title}</span>
      <span className={styles.qaS}>
        {entries.map((e) => e.recipeName).join(", ") || "Nothing logged"}
      </span>
    </span>
    <Icon name="arrow" />
  </button>
);

type WeekChartProps = Pick<
  Props,
  "date" | "today" | "week" | "targets" | "onDate"
>;

function WeekChart({ date, today, week, targets, onDate }: WeekChartProps) {
  const number = useNumber();
  const kcal = (n: number) => number(Math.round(n));
  const goal = targets?.kcal;
  // Food planned for a past day was not eaten: it doesn't count.
  const bars = week.map((day) => ({
    date: day.date,
    eaten: day.eaten.kcal,
    planned: day.date < today ? 0 : day.planned.kcal,
  }));
  const top = Math.max(
    (goal ?? 1) * 1.2,
    ...bars.map((bar) => (bar.eaten + bar.planned) * 1.15),
  );
  const height = (value: number) => `${(value / top) * 100}%`;

  const past = bars.filter((bar) => bar.date < today);
  const average = past.reduce((sum, bar) => sum + bar.eaten, 0) / past.length;
  const onTarget = past.filter(
    (bar) => goal && Math.abs(bar.eaten - goal) <= goal * 0.1,
  ).length;

  return (
    <section className={styles.card} aria-labelledby="week-title">
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle} id="week-title">
          This week
        </h2>
        <p className={styles.cardSub}>
          {past.length > 0
            ? `Avg ${kcal(average)} kcal/day${goal ? ` · ${onTarget}/${past.length} on target` : ""}`
            : "Planned week"}
        </p>
      </div>
      <div className={styles.trend}>
        {goal && (
          <div className={styles.trendTrack} aria-hidden="true">
            <div className={styles.trendGoal} style={{ bottom: height(goal) }}>
              <span>{kcal(goal)}</span>
            </div>
          </div>
        )}
        {bars.map((bar) => {
          const over = goal !== undefined && bar.eaten > goal;
          const facts = [
            bar.eaten > 0 && `${kcal(bar.eaten)} kcal eaten`,
            bar.planned > 0 && `${kcal(bar.planned)} kcal planned`,
            over && "over goal",
          ].filter(Boolean);
          return (
            <button
              key={bar.date}
              type="button"
              className={[
                styles.tcol,
                bar.date === date && styles.isSelected,
                bar.date === today && styles.isToday,
                over && styles.isOver,
              ]
                .filter(Boolean)
                .join(" ")}
              aria-pressed={bar.date === date}
              onClick={() => onDate(bar.date)}
            >
              <span className={styles.tcolTrack} aria-hidden="true">
                <span className={styles.tcolVal}>
                  {facts.length > 0 && kcal(bar.eaten + bar.planned)}
                  {over && " ▲"}
                </span>
                {bar.planned > 0 && (
                  <span
                    className={styles.tcolPlan}
                    style={{ height: height(bar.planned) }}
                  />
                )}
                {bar.eaten > 0 && (
                  <span
                    className={styles.tcolEaten}
                    style={{ height: height(bar.eaten) }}
                  />
                )}
              </span>
              <span className={ui.srOnly}>
                {fullDate(bar.date)}: {facts.join(", ") || "nothing logged"}
              </span>
              <span className={styles.tcolLbl} aria-hidden="true">
                {fullDate(bar.date).slice(0, 1)}
              </span>
            </button>
          );
        })}
      </div>
      <div className={styles.legend}>
        <span>
          <i />
          Eaten
        </span>
        <span>
          <i className={styles.p} />
          Planned
        </span>
        <span>
          <i className={styles.o} />
          Over
        </span>
        <span>
          <i className={styles.g} />
          Goal
        </span>
      </div>
    </section>
  );
}
