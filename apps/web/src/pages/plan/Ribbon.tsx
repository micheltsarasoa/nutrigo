import { MEAL_SHARE, type SuggestedMeal } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { useNumber } from "../../locale.tsx";
import { MEAL_NAMES } from "../shared/day.ts";
import { shortDate } from "../shared/dates.ts";
import hero from "../shared/hero.module.css";
import styles from "./Hero.module.css";
import { dayStatus, TARGET_ZONE, type WeekDay } from "../shared/week.ts";

const STATUS = {
  empty: styles.isEmpty,
  under: styles.isUnder,
  on: "",
  over: styles.isOver,
};

// The drawing is 700 × 152: 100 per day, from 45% of the goal at the bottom to 130% at the top.
const xOf = (day: number) => 50 + day * 100;
const yOf = (share: number) =>
  136 - ((Math.min(Math.max(share, 0.45), 1.3) - 0.45) / 0.85) * 116;

type Point = [x: number, y: number];

/** A smooth curve through the points (Catmull-Rom, written as Bézier curves). */
function curve(points: Point[]) {
  const at = (i: number) =>
    points[Math.min(Math.max(i, 0), points.length - 1)]!;
  const near = ([x, y]: Point, [x1, y1]: Point, [x2, y2]: Point) =>
    `${x + (x2 - x1) / 6},${y + (y2 - y1) / 6}`;
  const parts = points
    .slice(1)
    .map(
      (end, i) =>
        `C${near(at(i), at(i - 1), end)} ${near(end, at(i + 2), at(i))} ${end}`,
    );
  return `M${points[0]} ${parts.join(" ")}`;
}

/** A path that moves to its new shape. The attribute is for browsers without `d` in CSS. */
const drawn = (d: string) => ({
  d,
  style: { d: `path("${d}")` } as CSSProperties,
});

type Props = {
  week: WeekDay[];
  today: string;
  goal: number;
  suggested: SuggestedMeal[];
  onPoint: (date: string | null) => void;
  onDay: (date: string) => void;
};

/** The week's energy: a curve against the target zone, then one bar per meal and one button per day. */
export function Ribbon({
  week,
  today,
  goal,
  suggested,
  onPoint,
  onDay,
}: Props) {
  const number = useNumber();
  const days = week.map(({ date, total }, i) => ({
    date,
    kcal: Math.round(total.kcal),
    status: dayStatus(total.kcal, goal),
    x: xOf(i),
    y: yOf(total.kcal / goal),
  }));
  const now = days.find((day) => day.date === today);
  // Solid up to today, dotted after.
  const solid = now?.x ?? (week[0]!.date < today ? 700 : 0);
  const lineOf = (ys: number[]) =>
    curve([
      [0, ys[0]!],
      ...ys.map((y, i): Point => [xOf(i), y]),
      [700, ys[6]!],
    ]);
  const line = lineOf(days.map(({ y }) => y));
  // With the suggestions, in dashes.
  const ideas = week.map(({ date, total }) => {
    const meals = suggested.filter((meal) => meal.date === date);
    return {
      date,
      added: meals.length > 0,
      y: yOf(meals.reduce((sum, meal) => sum + meal.kcal, total.kcal) / goal),
    };
  });
  const zone = { top: yOf(TARGET_ZONE.to), bottom: yOf(TARGET_ZONE.from) };
  return (
    <div className={styles.ribbon}>
      <div className={styles.ribbonHead}>
        <p className={hero.eyebrow}>Energy ribbon · planned kcal per day</p>
        <div className={styles.rlegend} aria-hidden="true">
          <span>
            <i />
            Target zone
          </span>
          <span>
            <i className={styles.l} />
            Plan
          </span>
          <span>
            <i className={styles.o} />
            Over
          </span>
          {suggested.length > 0 && (
            <span>
              <i className={styles.d} />
              After suggestions
            </span>
          )}
        </div>
      </div>
      <svg
        viewBox="0 0 700 152"
        role="img"
        aria-label={`Planned calories for each day of the week, for a goal of ${number(goal)} kcal`}
      >
        <defs>
          <linearGradient id="ribbon-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--hero-kcal)" stopOpacity=".42" />
            <stop offset="1" stopColor="var(--hero-kcal)" stopOpacity="0" />
          </linearGradient>
          <clipPath id="ribbon-past">
            <rect width={solid} height="152" />
          </clipPath>
          <clipPath id="ribbon-future">
            <rect x={solid} width={700 - solid} height="152" />
          </clipPath>
        </defs>
        <rect
          className={styles.rbPast}
          y="4"
          width={now ? now.x - 50 : solid}
          height="132"
          rx="14"
        />
        <rect
          className={styles.rbBand}
          y={zone.top}
          width="700"
          height={zone.bottom - zone.top}
          rx="6"
        />
        <text
          className={styles.rbBandLbl}
          x="692"
          y={zone.top - 6}
          textAnchor="end"
        >
          Target zone
        </text>
        <line className={styles.rbGoal} x2="700" y1={yOf(1)} y2={yOf(1)} />
        <path
          className={styles.rbArea}
          fill="url(#ribbon-fade)"
          {...drawn(`${line} L700,136 L0,136 Z`)}
        />
        <path
          className={styles.rbLine}
          clipPath="url(#ribbon-past)"
          {...drawn(line)}
        />
        <path
          className={`${styles.rbLine} ${styles.rbLineFuture}`}
          clipPath="url(#ribbon-future)"
          {...drawn(line)}
        />
        {now && (
          <>
            <line
              className={styles.rbToday}
              x1={now.x}
              x2={now.x}
              y1="4"
              y2="136"
            />
            <text
              className={styles.rbTodayLbl}
              x={now.x}
              y="150"
              textAnchor="middle"
            >
              Today
            </text>
            <circle className={styles.rbPing} cx={now.x} cy={now.y} r="6.5" />
          </>
        )}
        {suggested.length > 0 && (
          <path className={styles.rbPrev} d={lineOf(ideas.map(({ y }) => y))} />
        )}
        {ideas.map(
          ({ date, added, y }, i) =>
            added && (
              <circle
                key={date}
                className={styles.rbGpt}
                cx={xOf(i)}
                cy={y}
                r="4"
              />
            ),
        )}
        {days.map(({ date, kcal, status, x, y }) => (
          <g key={date}>
            <circle
              className={`${styles.rbPt} ${STATUS[status]} ${date === today ? styles.isToday : ""}`}
              cx={x}
              cy={y}
              r="6.5"
            />
            <text
              className={`${styles.rbVal} ${STATUS[status]}`}
              x={x}
              y={y - 14}
            >
              {status === "over" && "▲ "}
              {kcal ? number(kcal) : "–"}
            </text>
          </g>
        ))}
      </svg>
      <div className={styles.heat} aria-hidden="true">
        {week.map(({ date, meals }) => (
          <div key={date} className={styles.heatCol}>
            {meals.map(({ slot, kcal }) => {
              const share = kcal / (MEAL_SHARE[slot] * goal);
              return (
                <span
                  key={slot}
                  className={`${styles.heatCell} ${!kcal ? (suggested.some((idea) => idea.date === date && idea.slot === slot) ? styles.isGhost : styles.isEmpty) : share > 1.6 ? styles.isOver : ""}`}
                  style={{
                    opacity: kcal ? 0.28 + 0.72 * Math.min(share, 1) : 1,
                  }}
                  title={`${MEAL_NAMES[slot]}: ${number(Math.round(kcal))} kcal`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className={styles.rdays}>
        {week.map(({ date }) => {
          const [weekday, day] = shortDate(date).split(" ");
          return (
            <button
              key={date}
              type="button"
              className={`${styles.rday} ${date === today ? styles.isToday : ""}`}
              aria-label={`Show ${shortDate(date)} on the board`}
              onPointerEnter={() => onPoint(date)}
              onPointerLeave={() => onPoint(null)}
              onClick={() => onDay(date)}
            >
              {weekday} <b>{day}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
