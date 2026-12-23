import type { Macros, Targets } from "@nutrigo/shared";
import type { CSSProperties, ReactNode } from "react";
import { useNumber } from "../../locale.tsx";
import { Arc } from "./Arc.tsx";
import { energySplit, percent } from "./day.ts";
import styles from "./Nutrition.module.css";
import { MACROS } from "./SplitBar.tsx";
import { useGrams } from "./use-grams.ts";

/** Between two parts of the ring, in %. */
const GAP = 1.2;
const RING = { carbs: styles.dnC, protein: styles.dnP, fat: styles.dnF };

type DonutProps = {
  nutrition: Macros;
  /** In the ring. */
  middle: ReactNode;
  unit: string;
  radius?: number;
  /** After the name of a macro, from its share of the energy. */
  note: (share: string) => string;
};

/** Where the energy comes from: a ring, and the grams beside it. */
export function Donut({
  nutrition,
  middle,
  unit,
  radius = 56,
  note,
}: DonutProps) {
  const grams = useGrams();
  const split = energySplit(nutrition);
  const start = {
    carbs: 0,
    protein: split.carbs * 100,
    fat: (split.carbs + split.protein) * 100,
  };
  return (
    <div className={styles.donut}>
      <div className={styles.donutSvg}>
        <svg viewBox="0 0 132 132" aria-hidden="true">
          <circle className={styles.oTrk} cx="66" cy="66" r={radius} />
          {MACROS.map(({ key }) => (
            <Arc
              key={key}
              className={RING[key]!}
              centre={66}
              radius={radius}
              start={start[key]}
              length={split[key] * 100 - GAP}
            />
          ))}
        </svg>
        <div className={styles.donutMid}>
          <b>{middle}</b>
          <small>{unit}</small>
        </div>
      </div>
      <div className={styles.nleg}>
        {MACROS.map(({ key, name }) => (
          <div
            key={key}
            style={
              {
                "--c": key === "fat" ? "var(--hero-fat)" : `var(--${key})`,
              } as CSSProperties
            }
          >
            <i />
            <span>
              {name}
              <em>{note(percent(split[key], 1))}</em>
            </span>
            <b>{grams(nutrition[key])} g</b>
          </div>
        ))}
      </div>
    </div>
  );
}

const GOALS = [
  { key: "kcal", name: "Energy", unit: "kcal" },
  { key: "carbs", name: "Carbs", unit: "g" },
  { key: "protein", name: "Protein", unit: "g" },
  { key: "fat", name: "Fat", unit: "g" },
] as const;

type GoalBarsProps = {
  nutrition: Macros;
  targets: Targets;
  /** Writes the goal too: "453 kcal of 2 200". */
  hasGoal?: boolean;
};

/** The part of each daily goal, in four bars. */
export function GoalBars({
  nutrition,
  targets,
  hasGoal = false,
}: GoalBarsProps) {
  const number = useNumber();
  const grams = useGrams();
  return (
    <div className={styles.gbars}>
      {GOALS.map(({ key, name, unit }) => {
        const goal = targets[key];
        const value = nutrition[key];
        if (!goal) return null;
        return (
          <div
            key={key}
            className={`${styles.gbar} ${value > goal * 1.05 ? styles.isOver : ""}`}
            style={{ "--c": `var(--${key})` } as CSSProperties}
          >
            <div className={styles.gbarTop}>
              <span>
                {name}{" "}
                <b>
                  {grams(value)} {unit}
                </b>
                {hasGoal && ` of ${number(goal)}`}
              </span>
              <em>{percent(value, goal)}</em>
            </div>
            <i>
              <s style={{ width: percent(Math.min(value, goal), goal) }} />
            </i>
          </div>
        );
      })}
    </div>
  );
}
