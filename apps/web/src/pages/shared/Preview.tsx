import type { Macros, Targets } from "@nutrigo/shared";
import { Fragment, type ReactNode } from "react";
import { useNumber } from "../../locale.tsx";
import { percent } from "./day.ts";
import styles from "./Dialog.module.css";
import { Arc } from "./Arc.tsx";
import { useCount } from "./use-count.ts";

const RINGS = [
  { key: "kcal", radius: 58, colour: styles.pvK },
  { key: "carbs", radius: 45, colour: styles.pvC },
  { key: "protein", radius: 36, colour: styles.pvP },
  { key: "fat", radius: 27, colour: styles.pvF },
] as const;
const BARS = [
  { key: "carbs", name: "Carbs", colour: styles.pvmC },
  { key: "protein", name: "Protein", colour: styles.pvmP },
  { key: "fat", name: "Fat", colour: styles.pvmF },
] as const;

const NOTHING: Macros = { kcal: 0, carbs: 0, protein: 0, fat: 0 };

type Props = {
  before: Macros;
  added: Macros;
  /** The figures written next to the rings. */
  shown: Macros;
  sign?: string;
  unit: string;
  targets: Targets | null;
  /** From here a ring turns orange, as a share of the goal. */
  limit?: number;
  /** What it means for the day. */
  children: ReactNode;
};

/** The rings of the day with the new food, and its figures. */
export function Preview({
  before,
  added,
  shown,
  sign = "",
  unit,
  targets,
  limit = 1,
  children,
}: Props) {
  const number = useNumber();
  const kcal = useCount(shown.kcal, 450);
  return (
    <section
      className={styles.preview}
      data-surface="hero"
      aria-label="Nutrition preview"
    >
      <Orbit before={before} added={added} targets={targets} limit={limit} />
      <div>
        <div className={styles.pvHead}>
          <span className={styles.pvKcal}>
            {sign}
            {number(Math.round(kcal))}
          </span>
          <span className={styles.pvKcalUnit}>{unit}</span>
        </div>
        <div className={styles.pvMacros}>
          {BARS.map(({ key, name, colour }) => {
            const goal = targets?.[key];
            return (
              <div key={key} className={`${styles.pvm} ${colour}`}>
                <div className={styles.pvmTop}>
                  <i />
                  {name}
                  <b>{Math.round(shown[key])} g</b>
                </div>
                {goal && (
                  <>
                    <div className={styles.pvmBar}>
                      <i
                        style={{
                          width: `${Math.min((shown[key] / goal) * 100, 100)}%`,
                        }}
                      />
                    </div>
                    <span className={styles.pvmPct}>
                      {percent(shown[key], goal)} of goal
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className={styles.pvAfter}>{children}</p>
      </div>
    </section>
  );
}

type OrbitProps = Pick<Props, "added" | "targets" | "limit"> & {
  before?: Macros;
};

/** One ring for the kcal and one per macro, against the goals of the day. */
export const Orbit = ({
  before = NOTHING,
  added,
  targets,
  limit = 1,
}: OrbitProps) => (
  <svg
    className={styles.pvOrbit}
    viewBox="0 0 132 132"
    fill="none"
    aria-hidden="true"
  >
    <g transform="rotate(-90 66 66)">
      {RINGS.map(({ key, radius, colour }) => {
        const goal = targets?.[key];
        const share = (n: number) => (goal ? (n / goal) * 100 : 0);
        const start = Math.min(share(before[key]), 100);
        const over = goal != null && before[key] + added[key] > goal * limit;
        return (
          <Fragment key={key}>
            <circle className={styles.pvTrack} cx="66" cy="66" r={radius} />
            <Arc
              className={`${styles.pvBase} ${colour}`}
              centre={66}
              radius={radius}
              start={0}
              length={start}
            />
            <Arc
              className={`${styles.pvAdd} ${colour} ${over ? styles.isOver : ""}`}
              centre={66}
              radius={radius}
              start={start}
              length={Math.min(share(added[key]), 100 - start)}
            />
          </Fragment>
        );
      })}
    </g>
  </svg>
);
