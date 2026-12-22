import type { Targets } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { Count } from "../shared/Count.tsx";
import { percent } from "../shared/day.ts";
import hero from "../shared/hero.module.css";
import { Rich } from "../shared/Rich.tsx";
import { ADVICE, GAPS, GROCERIES } from "./demo.ts";
import styles from "./Hero.module.css";
import { Ribbon } from "./Ribbon.tsx";
import { energySplit, summaryOf, TARGET_ZONE, type WeekDay } from "./week.ts";

type Props = {
  week: WeekDay[];
  today: string;
  /** "Week 43 · This week" */
  when: string;
  targets: Targets;
  saving: boolean;
  onDay: (date: string) => void;
  onFillGaps: () => void;
  onBuildList: () => void;
};

/** The green card: the week against the goals. */
export function Hero({ week, today, when, targets, saving, ...on }: Props) {
  const number = useNumber();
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
      <Ribbon week={week} today={today} goal={goal} onDay={on.onDay} />
      <div className={styles.wheroBody}>
        <div>
          <p className={hero.eyebrow}>{when}</p>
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
          <Kpi label="Groceries" unit="€" note={`${GROCERIES.items} items`}>
            {(GROCERIES.cents / 100).toFixed(2).replace(".", ",")}
          </Kpi>
        </dl>
        <EnergySplit average={average} targets={targets} />
      </div>
      <div className={`${hero.insight} ${styles.insight}`}>
        <span className={hero.insightIc} aria-hidden="true">
          <Icon name="spark" />
        </span>
        <p className={hero.insightText}>
          <Rich text={ADVICE} />
        </p>
        <div className={styles.insightActs}>
          <button
            type="button"
            className={`${hero.insightBtn} ${styles.insightBtn}`}
            disabled={saving}
            onClick={on.onFillGaps}
          >
            <Icon name="spark" />
            Fill {GAPS} gaps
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
