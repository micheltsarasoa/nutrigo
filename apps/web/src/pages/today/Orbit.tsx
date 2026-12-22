import { MealType, type Targets } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { useNumber } from "../../locale.tsx";
import { Count } from "../shared/Count.tsx";
import { type Day, MEAL_NAMES, percent } from "../shared/day.ts";
import styles from "./Hero.module.css";

const MACROS = [
  { key: "carbs", radius: 107, arc: styles.oArcC, hatch: styles.hatchC },
  { key: "protein", radius: 92, arc: styles.oArcP, hatch: styles.hatchP },
  { key: "fat", radius: 77, arc: styles.oArcF, hatch: styles.hatchF },
] as const;
const MEAL_COLOURS: Record<MealType, string | undefined> = {
  breakfast: styles.oSegBreakfast,
  lunch: styles.oSegLunch,
  snack: styles.oSegSnack,
  dinner: styles.oSegDinner,
};

type Props = {
  day: Day;
  date: string;
  today: string;
  targets: Targets;
  /** The meal under the mouse: the others fade. */
  focus: MealType | null;
  label: string;
};

/** Four rings: kcal split by meal, then carbs, protein and fat. Hatched: planned. */
export function Orbit({ day, date, today, targets, focus, label }: Props) {
  const { eaten, planned } = day;
  const over = eaten.kcal > targets.kcal;
  // Ring lengths are percentages. Over the goal, the full ring is what was eaten.
  const full = Math.max(targets.kcal, eaten.kcal);
  const eatenShare = (eaten.kcal / full) * 100;
  const plannedShare = Math.min((planned.kcal / full) * 100, 100 - eatenShare);
  const willBeOver = eaten.kcal + planned.kcal > targets.kcal;

  let start = 0;
  const segments = day.meals.map((meal) => {
    const length = (meal.eaten.kcal / full) * 100;
    start += length;
    return { slot: meal.slot, start: start - length, length };
  });

  return (
    <div
      className={[styles.orbit, over && styles.isOver, focus && styles.isFocus]
        .filter(Boolean)
        .join(" ")}
    >
      <svg
        className={styles.orbitSvg}
        viewBox="0 0 300 300"
        role="img"
        aria-label={label}
      >
        <defs>
          <Hatch
            id="hatch-kcal"
            colour={willBeOver ? styles.hatchO : styles.hatchK}
            width={2}
            step={5}
          />
          {MACROS.map(({ key, hatch }) => (
            <Hatch
              key={key}
              id={`hatch-${key}`}
              colour={hatch}
              width={1.6}
              step={4}
            />
          ))}
        </defs>
        <Ticks />
        <g transform="rotate(-90 150 150)">
          <circle
            className={`${styles.oTrk} ${styles.oK}`}
            cx="150"
            cy="150"
            r="130"
          />
          <Arc
            className={`${styles.oPlan} ${styles.oK}`}
            radius={130}
            start={eatenShare}
            length={plannedShare}
            hatch="kcal"
          />
          <g className={styles.oSegs}>
            {segments.map(({ slot, start, length }) => (
              <Arc
                key={slot}
                className={[
                  styles.oSeg,
                  styles.oK,
                  MEAL_COLOURS[slot],
                  slot === focus && styles.isFocus,
                ]
                  .filter(Boolean)
                  .join(" ")}
                radius={130}
                start={start}
                length={length - 0.6} // a small gap between meals
              />
            ))}
          </g>
          {MACROS.map(({ key, radius, arc }) => {
            const goal = targets[key] ?? 0;
            const done = goal ? Math.min((eaten[key] / goal) * 100, 100) : 0;
            const next = goal
              ? Math.min((planned[key] / goal) * 100, 100 - done)
              : 0;
            return (
              <g key={key}>
                <circle
                  className={`${styles.oTrk} ${styles.oM}`}
                  cx="150"
                  cy="150"
                  r={radius}
                />
                <Arc
                  className={`${styles.oPlan} ${styles.oM}`}
                  radius={radius}
                  start={done}
                  length={next}
                  hatch={key}
                />
                <Arc
                  className={`${styles.oArc} ${styles.oM} ${arc}`}
                  radius={radius}
                  start={0}
                  length={done}
                />
              </g>
            );
          })}
        </g>
        {eatenShare > 0.5 && (
          <g
            className={styles.comet}
            style={{ transform: `rotate(${eatenShare * 3.6}deg)` }}
          >
            <circle cx="150" cy="20" r="4.5" />
          </g>
        )}
      </svg>
      {/* A new key plays the ripple again. */}
      <span
        key={`${eaten.kcal} ${planned.kcal}`}
        className={styles.pulse}
        aria-hidden="true"
      />
      <Centre
        day={day}
        date={date}
        today={today}
        goal={targets.kcal}
        focus={focus}
      />
    </div>
  );
}

type ArcProps = {
  className: string;
  /** The middle of the drawing. */
  centre?: number;
  radius: number;
  start: number;
  length: number;
  hatch?: string;
};

export function Arc({
  className,
  centre = 150,
  radius,
  start,
  length,
  hatch,
}: ArcProps) {
  if (length < 0.3) return null; // a round cap would still draw a dot
  return (
    <circle
      className={className}
      cx={centre}
      cy={centre}
      r={radius}
      pathLength={100}
      stroke={hatch && `url(#hatch-${hatch})`}
      style={{ strokeDasharray: `${length} 100`, strokeDashoffset: -start }}
    />
  );
}

type HatchProps = {
  id: string;
  colour: string | undefined;
  width: number;
  step: number;
};

const Hatch = ({ id, colour, width, step }: HatchProps) => (
  <pattern
    id={id}
    width={step}
    height={step}
    patternUnits="userSpaceOnUse"
    patternTransform="rotate(45)"
  >
    <rect className={colour} width={width} height={step} />
  </pattern>
);

/** 72 small marks around the rings, every sixth one longer. */
const Ticks = () => (
  <>
    {Array.from({ length: 72 }, (_, i) => (
      <line
        key={i}
        className={`${styles.oTick} ${i % 6 ? "" : styles.isMajor}`}
        x1="150"
        x2="150"
        y1={i % 6 ? 7 : 8.5}
        y2="3"
        transform={`rotate(${i * 5} 150 150)`}
      />
    ))}
  </>
);

type CentreProps = Omit<Props, "targets" | "label"> & { goal: number };

function Centre({ day, date, today, goal, focus }: CentreProps) {
  const number = useNumber();
  const { eaten, planned } = day;
  const text = (label: string, value: ReactNode, note: string) => (
    <div className={styles.orbitCenter} aria-hidden="true">
      <span className={styles.orbitLabel}>{label}</span>
      <span className={styles.orbitValue}>{value}</span>
      <span className={styles.orbitSub}>{note}</span>
    </div>
  );
  const kcal = (n: number) => number(Math.round(n));
  const ofGoal = `of ${kcal(goal)} kcal`;

  const meal = day.meals.find(({ slot }) => slot === focus);
  if (meal) {
    const total = meal.eaten.kcal + meal.planned.kcal;
    return text(
      MEAL_NAMES[meal.slot],
      <Count value={total} />,
      `kcal · ${percent(total, goal)} of goal`,
    );
  }
  if (date > today)
    return text("Planned", <Count value={planned.kcal} />, ofGoal);
  if (eaten.kcal > goal)
    return text(
      "Over goal",
      <>
        +<Count value={eaten.kcal - goal} />
      </>,
      "kcal over ▲",
    );
  if (date < today) return text("Eaten", <Count value={eaten.kcal} />, ofGoal);
  return text("Left", <Count value={goal - eaten.kcal} />, ofGoal);
}
