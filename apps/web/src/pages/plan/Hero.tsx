import type { GroceryPreview, SuggestedMeal, Targets } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useNumber } from "../../locale.tsx";
import { Count } from "../shared/Count.tsx";
import { energySplit, percent } from "../shared/day.ts";
import hero from "../shared/hero.module.css";
import { Rich } from "../shared/Rich.tsx";
import { weekAdvice } from "./advice.ts";
import styles from "./Hero.module.css";
import { Ribbon } from "./Ribbon.tsx";
import { summaryOf, TARGET_ZONE, type WeekDay } from "../shared/week.ts";

type Props = {
  week: WeekDay[];
  today: string;
  weekNumber: number;
  /** "This week" */
  when: string;
  targets: Targets;
  /** What Fill gaps would add. Null while loading. */
  gaps: SuggestedMeal[] | null;
  /** The whole week's list. Null while loading, or without a meal. */
  groceries: GroceryPreview | null;
  /** Suggestions on the board: their effect is drawn. */
  suggested: SuggestedMeal[];
  onPoint: (date: string | null) => void;
  onDay: (date: string) => void;
  onFillGaps: () => void;
  onBuildList: () => void;
};

/** The green card: the week against the goals. */
export function Hero({
  week,
  today,
  weekNumber,
  when,
  targets,
  gaps,
  groceries,
  suggested,
  ...on
}: Props) {
  const number = useNumber();
  const money = useEUR();
  const toBuy = groceries?.items.filter((item) => !item.atHome).length ?? 0;
  const goal = targets.kcal;
  const { average, onTarget, over, filledSlots } = summaryOf(week, goal);
  const off = Math.round((average?.kcal ?? goal) - goal);
  const tooHigh = off > goal * (TARGET_ZONE.to - 1);
  return (
    <section
      className={styles.whero}
      data-surface="hero"
      aria-labelledby="hero-title"
    >
      <div
        className={`${hero.heroAura} ${styles.heroAura}`}
        aria-hidden="true"
      />
      <Ribbon
        week={week}
        today={today}
        goal={goal}
        suggested={suggested}
        onPoint={on.onPoint}
        onDay={on.onDay}
      />
      <div className={styles.wheroBody}>
        <div>
          <p className={hero.eyebrow}>
            Week {weekNumber} · {when}
          </p>
          <h2 className={hero.heroTitle} id="hero-title">
            {!average
              ? "Nothing planned yet"
              : onTarget === 7
                ? "Every day on target"
                : `${onTarget} of 7 days on target`}
          </h2>
        </div>
        <dl className={`${hero.kpis} ${styles.kpis}`}>
          <Kpi
            label="Avg / day"
            unit="kcal"
            note={
              !average
                ? `goal ${number(goal)}`
                : tooHigh
                  ? `▲ ${number(off)} over goal`
                  : off < -goal * (TARGET_ZONE.to - 1)
                    ? `${number(-off)} under goal`
                    : "on target"
            }
            warn={tooHigh}
          >
            <Count value={average?.kcal ?? 0} />
          </Kpi>
          <Kpi
            label="On target"
            unit="/ 7"
            note={over ? `${over} over` : "days"}
          >
            <Count value={onTarget} />
          </Kpi>
          <Kpi label="Meals" unit="/ 28" note={`${28 - filledSlots} empty`}>
            <Count value={filledSlots} />
          </Kpi>
          <Kpi
            label="Groceries"
            unit="€"
            note={`${toBuy} item${toBuy === 1 ? "" : "s"}`}
          >
            {money(groceries?.estimatedCents ?? 0)
              .replace("€", "")
              .trim()}
          </Kpi>
        </dl>
        <EnergySplit average={average} targets={targets} />
      </div>
      <div className={`${hero.insight} ${styles.insight}`}>
        <span className={hero.insightIc} aria-hidden="true">
          <Icon name="spark" />
        </span>
        <p className={hero.insightText}>
          {gaps && (
            <Rich
              text={weekAdvice(week, targets, {
                today,
                gaps,
                weekNumber,
                number,
              })}
            />
          )}
        </p>
        <div className={styles.insightActs}>
          <button
            type="button"
            className={`${hero.insightBtn} ${styles.insightBtn}`}
            disabled={!gaps?.length || suggested.length > 0}
            onClick={on.onFillGaps}
          >
            <Icon name="spark" />
            {suggested.length
              ? "Previewing"
              : gaps?.length === 0
                ? "No gaps"
                : `Fill ${gaps?.length ?? ""} gap${gaps?.length === 1 ? "" : "s"}`}
          </button>
          <button
            type="button"
            className={`${hero.insightBtn} ${styles.insightBtn} ${styles.insightBtnGhost}`}
            disabled={!average}
            onClick={on.onBuildList}
          >
            <Icon name="groceries" />
            Build grocery list
          </button>
        </div>
      </div>
    </section>
  );
}

type KpiProps = {
  label: string;
  unit: string;
  note: string;
  warn?: boolean;
  children: ReactNode;
};

const Kpi = ({ label, unit, note, warn, children }: KpiProps) => (
  <div className={`${hero.kpi} ${styles.kpi}`}>
    <dt>{label}</dt>
    <dd>
      <b>{children}</b>
      <span>{unit}</span>
      <small className={warn ? styles.isOver : ""}>{note}</small>
    </dd>
  </div>
);

const MACROS = [
  { key: "carbs", label: "Carbs", colour: "--carbs" },
  { key: "protein", label: "Protein", colour: "--protein" },
  { key: "fat", label: "Fat", colour: "--hero-fat" },
] as const;

type SplitProps = {
  average: ReturnType<typeof summaryOf>["average"];
  targets: Targets;
};

/** Where the week's energy comes from, next to the goal. */
function EnergySplit({ average, targets }: SplitProps) {
  const split = average && energySplit(average);
  const { carbs, protein, fat } = targets;
  const goal =
    carbs != null && protein != null && fat != null
      ? energySplit({ carbs, protein, fat })
      : null;
  return (
    <div className={styles.msplit}>
      <div className={styles.msplitHead}>
        <span>Energy split, week</span>
        {goal && (
          <span>
            goal{" "}
            {MACROS.map(({ key }) => Math.round(goal[key] * 100)).join(" · ")} %
          </span>
        )}
      </div>
      <SplitBar split={split} />
      {goal && <SplitBar split={goal} className={styles.msplitBarGoal} />}
      <div className={styles.msplitLegend}>
        {MACROS.map(({ key, label, colour }) => (
          <span key={key}>
            <i style={{ background: `var(${colour})` }} />
            {label} <b>{split ? percent(split[key], 1) : "–"}</b>
          </span>
        ))}
        <span>
          Protein avg{" "}
          <b>{average ? `${Math.round(average.protein)} g` : "–"}</b>
        </span>
      </div>
    </div>
  );
}

type SplitBarProps = {
  split: ReturnType<typeof energySplit> | null;
  className?: string;
};

const SplitBar = ({ split, className = "" }: SplitBarProps) => (
  <div className={`${styles.msplitBar} ${className}`} aria-hidden="true">
    {MACROS.map(({ key, colour }) => (
      <i
        key={key}
        style={{
          background: `var(${colour})`,
          flexBasis: split ? percent(split[key], 1) : "33.3%",
        }}
      />
    ))}
  </div>
);
