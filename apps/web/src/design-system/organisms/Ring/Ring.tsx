import { useId, type CSSProperties } from "react";
import { useNumber } from "../../../locale.tsx";
import styles from "./Ring.module.css";

// Calories ring from the Today sketch (sprint-3-today.html). Over target follows dataviz.html:
// full orange ring, and the caption says by how much (never colour alone).
const R = 80;
const C = 2 * Math.PI * R;

type Props = {
  kcal: number;
  /** Daily target in kcal; 0 or missing means no target. */
  target?: number;
  /** Draw the arc with no animation (the playground's reduced-motion state). */
  still?: boolean;
  orbit?: readonly {
    kind: "carbs" | "protein" | "fat";
    value: number;
    target: number;
    planned?: number;
  }[];
  orbitLabel?: string;
  planned?: number;
};

export function Ring({
  kcal,
  target = 0,
  still = false,
  orbit,
  orbitLabel,
  planned = 0,
}: Props) {
  const n = useNumber();
  const pattern = useId();
  const hatched = `url(#${pattern})`;
  const remaining =
    target > 0
      ? Math.max(
          0,
          Math.min(1, (kcal + planned) / target) - Math.min(1, kcal / target),
        )
      : 0;
  const over = target > 0 && kcal > target;
  const drawn = target > 0 && kcal > 0 ? Math.min(1, kcal / target) : 0;
  const label = `${n(kcal)} kcal${target > 0 ? ` of ${n(target)}` : ", no target"}${over ? ", over target" : ""}${planned > 0 ? `, ${n(planned)} kcal planned` : ""}`;
  const caption =
    target <= 0
      ? "no target"
      : over
        ? `+${n(kcal - target)} kcal over ▲`
        : `of ${n(target)} kcal`;
  const arc = [styles.arc, over && styles.over, still && styles.still]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      role="img"
      aria-label={label}
      className={`${styles.ring} ${orbit ? styles.orbit : ""}`}
    >
      <svg viewBox="0 0 184 184" className={styles.svg} aria-hidden="true">
        {orbit && (
          <defs>
            <pattern
              id={pattern}
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(40)"
            >
              <rect width="2" height="5" className={styles.hatch} />
            </pattern>
          </defs>
        )}
        {orbit &&
          Array.from({ length: 60 }, (_, i) => (
            <line
              key={i}
              className={styles.tick}
              x1="92"
              x2="92"
              y1={i % 5 === 0 ? 1 : 3}
              y2="6"
              transform={`rotate(${i * 6} 92 92)`}
            />
          ))}
        <circle cx="92" cy="92" r={R} className={styles.track} />
        {orbit && remaining > 0 && (
          <circle
            cx="92"
            cy="92"
            r={R}
            fill="none"
            stroke={hatched}
            strokeWidth="12"
            pathLength="100"
            strokeDasharray={`${remaining * 100} 100`}
            strokeDashoffset={-drawn * 100}
            transform="rotate(-90 92 92)"
          />
        )}
        {drawn > 0 && (
          <circle
            cx="92"
            cy="92"
            r={R}
            className={arc}
            strokeLinecap="round"
            strokeDasharray={`${(C * drawn).toFixed(2)} ${C.toFixed(2)}`}
            transform="rotate(-90 92 92)"
            style={{ "--circumference": C.toFixed(2) } as CSSProperties}
          />
        )}
        {orbit?.map(({ kind, value, target, planned = 0 }, i) => {
          const progress = target > 0 ? Math.min(value / target, 1) : 0;
          const r = 66 - 9 * i;
          const pending =
            target > 0
              ? Math.max(0, Math.min(1, (value + planned) / target) - progress)
              : 0;
          return (
            <g key={kind}>
              <circle className={styles.innerTrack} cx="92" cy="92" r={r} />
              {pending > 0 && (
                <circle
                  cx="92"
                  cy="92"
                  r={r}
                  fill="none"
                  stroke={hatched}
                  strokeWidth="5"
                  pathLength="100"
                  strokeDasharray={`${pending * 100} 100`}
                  strokeDashoffset={-progress * 100}
                  transform="rotate(-90 92 92)"
                />
              )}
              <circle
                className={`${styles.innerArc} ${styles[kind]}`}
                cx="92"
                cy="92"
                r={r}
                pathLength="100"
                strokeDasharray={`${progress * 100} 100`}
                transform="rotate(-90 92 92)"
              />
            </g>
          );
        })}
      </svg>
      <div className={styles.label}>
        {orbit && (
          <div className={styles.kicker}>
            {orbitLabel ?? (target <= 0 ? "Eaten" : over ? "Over" : "Left")}
          </div>
        )}
        <div className={styles.value}>
          {orbit && target > 0 && !orbitLabel ? (
            n(Math.abs(target - kcal))
          ) : (
            <>
              {n(kcal)} <small>kcal</small>
            </>
          )}
        </div>
        <div className={over ? styles.captionOver : styles.caption}>
          {caption}
        </div>
      </div>
    </div>
  );
}
