import type { Macros, Targets } from "@nutrigo/shared";
import { Fragment } from "react";
import { useNumber } from "../../locale.tsx";
import { percent } from "../shared/day.ts";
import styles from "./EntryDialog.module.css";
import { Arc } from "./Orbit.tsx";
import { useCount } from "../shared/use-count.ts";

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

type Props = {
  future: boolean;
  targets: Targets | null;
  added: Macros;
  before: Macros;
};

/** What the quantity brings, on top of the day. */
export function Preview({ added, before, future, targets }: Props) {
  const number = useNumber();
  const kcal = useCount(added.kcal, 450);
  const after = before.kcal + added.kcal;
  const left = targets && targets.kcal - after;
  return (
    <section
      className={styles.preview}
      data-surface="hero"
      aria-label="Nutrition preview"
    >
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
            const over = goal != null && before[key] + added[key] > goal;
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
      <div>
        <div className={styles.pvHead}>
          <span className={styles.pvKcal}>+{number(Math.round(kcal))}</span>
          <span className={styles.pvKcalUnit}>kcal</span>
        </div>
        <div className={styles.pvMacros}>
          {BARS.map(({ key, name, colour }) => {
            const goal = targets?.[key];
            return (
              <div key={key} className={`${styles.pvm} ${colour}`}>
                <div className={styles.pvmTop}>
                  <i />
                  {name}
                  <b>{Math.round(added[key])} g</b>
                </div>
                {goal && (
                  <>
                    <div className={styles.pvmBar}>
                      <i
                        style={{
                          width: `${Math.min((added[key] / goal) * 100, 100)}%`,
                        }}
                      />
                    </div>
                    <span className={styles.pvmPct}>
                      {percent(added[key], goal)} of goal
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className={styles.pvAfter}>
          {future ? "Planned day" : "Day"} after saving:{" "}
          <b>{number(Math.round(after))}</b>
          {left !== null && (
            <>
              {" "}
              / {number(targets!.kcal)} kcal ·{" "}
              {left >= 0 ? (
                <>
                  <b>{number(Math.round(left))}</b> left
                </>
              ) : (
                <b className={styles.isOver}>
                  +{number(Math.round(-left))} over ▲
                </b>
              )}
            </>
          )}
        </p>
      </div>
    </section>
  );
}
