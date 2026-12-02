import { useId, useState } from "react";
import { ChartTable } from "../ChartTable/index.ts";
import { useNumber } from "../../../locale.tsx";
import styles from "./ColumnChart.module.css";

// Week trend from the #217 sketch: Mon..Sun columns, eaten solid, planned hatched,
// over target orange with "▲ +N over" in the tooltip and table (never colour alone).
export type ChartDay = {
  day: string;
  kcal: number;
  eatenKcal?: number;
  slots?: readonly boolean[];
  status: "eaten" | "planned" | "none";
};

type Props = { days: ChartDay[]; target: number; ribbon?: boolean };

const W = 360;
const H = 200;
const L = 34;
const B = 24;
const TOP = 14;
const MAX = 2600;
const PW = (W - L - 8) / 7;
const BW = PW * 0.58;
const eatenOf = (day: ChartDay) =>
  day.eatenKcal ?? (day.status === "eaten" ? day.kcal : 0);
const mixed = (day: ChartDay) => eatenOf(day) > 0 && eatenOf(day) < day.kcal;
const parts = (day: ChartDay, n: (value: number) => string) =>
  `${n(eatenOf(day))} kcal eaten + ${n(day.kcal - eatenOf(day))} kcal planned`;

const overText = (d: ChartDay, target: number) =>
  d.kcal > target ? ` ▲ +${d.kcal - target} over` : "";

export function ColumnChart({ days, target, ribbon }: Props) {
  const n = useNumber();
  const [view, setView] = useState<"chart" | "table">("chart");
  const [tip, setTip] = useState<number | null>(null);
  const id = useId();
  const tipDay = tip === null ? undefined : days[tip];
  const empty = days.every((d) => d.status === "none");
  const maxKcal = Math.max(MAX, target, ...days.map(({ kcal }) => kcal));
  const y = (value: number) => TOP + (H - TOP - B) * (1 - value / maxKcal);

  if (ribbon) {
    const max = Math.max(100, target, ...days.map(({ kcal }) => kcal)) * 1.15;
    const height = 156;
    const baseline = 123;
    const ordinate = (kcal: number) => baseline - (kcal / max) * 96;
    const points = days.map((d, index) => ({
      ...d,
      x: 26 + index * 51,
      y: ordinate(d.kcal),
    }));
    const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
    return (
      <div className={styles.ribbon}>
        <p>Energy ribbon · planned kcal per day</p>
        <svg
          viewBox={`0 0 ${W} ${height}`}
          role="img"
          aria-label={points
            .map(
              ({ day, kcal, slots }) =>
                `${day}: ${n(kcal)} kcal${slots ? `, ${slots.filter((filled) => !filled).length} free slots` : ""}`,
            )
            .join(", ")}
        >
          {target > 0 && (
            <rect
              className={styles.goalBand}
              x="0"
              y={ordinate(target * 1.05)}
              width={W}
              height={ordinate(target * 0.95) - ordinate(target * 1.05)}
            />
          )}
          {target > 0 && (
            <line
              className={styles.goalLine}
              x1="0"
              x2={W}
              y1={ordinate(target)}
              y2={ordinate(target)}
            />
          )}
          {points.length > 0 && (
            <polygon
              className={styles.ribbonFill}
              points={`${points[0]!.x},${baseline} ${line} ${points.at(-1)!.x},${baseline}`}
            />
          )}
          <polyline className={styles.ribbonLine} points={line} />
          {points.map(({ day, kcal, x, y, slots }) => (
            <g key={day}>
              <circle
                className={`${styles.ribbonDot} ${target > 0 && kcal > target * 1.05 ? styles.overGoal : ""}`}
                cx={x}
                cy={y}
                r="4"
              />
              {slots?.map((filled, index) => (
                <rect
                  key={index}
                  x={x - 16 + index * 8}
                  y={baseline + 8}
                  width="6"
                  height="5"
                  rx="1"
                  className={filled ? styles.green : styles.emptySlot}
                />
              ))}
              <text x={x} y={y - 10} textAnchor="middle">
                {n(kcal)}
              </text>
              <text x={x} y={height - 8} textAnchor="middle">
                {day}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  }
  return (
    <div className={styles.root}>
      <div className={styles.toggle} role="group" aria-label="View">
        {(["chart", "table"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
          >
            {v === "chart" ? "Chart" : "Table"}
          </button>
        ))}
      </div>
      {view === "table" ? (
        <ChartTable
          caption="Calories per day this week"
          columns={[
            { label: "Day" },
            { label: "kcal", numeric: true },
            { label: "Status" },
          ]}
          rows={days.map((d) => [
            d.day,
            String(d.kcal),
            d.status === "none"
              ? "None"
              : (mixed(d)
                  ? parts(d, n)
                  : d.status === "eaten"
                    ? "Eaten"
                    : "Planned") + overText(d, target),
          ])}
        />
      ) : (
        <>
          <svg
            className={styles.svg}
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Calories per day this week against a target of ${n(target)} kcal`}
          >
            <defs>
              {(["green", "orange"] as const).map((c) => (
                <pattern
                  key={c}
                  id={`${id}-${c}`}
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="6" height="6" className={styles[`${c}Light`]} />
                  <rect width="2.5" height="6" className={styles[c]} />
                </pattern>
              ))}
            </defs>
            {[0, 1000, 2000].map((t) => (
              <g key={t}>
                <line
                  x1={L}
                  x2={W}
                  y1={y(t)}
                  y2={y(t)}
                  className={styles.grid}
                />
                <text x={L - 6} y={y(t) + 4} textAnchor="end">
                  {t}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const x = L + 8 + i * PW + (PW - BW) / 2;
              const over = d.kcal > target;
              const kind =
                d.status === "none" || d.kcal <= 0
                  ? "none"
                  : `${d.status}${over ? "-over" : ""}`;
              const tone = over ? "orange" : "green";
              const eaten = eatenOf(d);
              return (
                <g
                  key={d.day}
                  data-testid="column"
                  data-kind={kind}
                  tabIndex={0}
                  className={styles.col}
                  onMouseEnter={() => setTip(i)}
                  onMouseLeave={() => setTip(null)}
                  onFocus={() => setTip(i)}
                  onBlur={() => setTip(null)}
                >
                  <rect
                    x={x - 2}
                    y={TOP}
                    width={BW + 4}
                    height={H - TOP}
                    className={styles.hit}
                  />
                  {kind === "none" ? (
                    <line
                      x1={x}
                      x2={x + BW}
                      y1={y(0)}
                      y2={y(0)}
                      className={styles.baseline}
                      strokeLinecap="round"
                    />
                  ) : (
                    <>
                      {eaten > 0 && (
                        <rect
                          x={x}
                          y={y(eaten)}
                          width={BW}
                          height={y(0) - y(eaten)}
                          rx="4"
                          className={styles[tone]}
                        />
                      )}
                      {d.kcal > eaten && (
                        <rect
                          x={x}
                          y={y(d.kcal)}
                          width={BW}
                          height={y(eaten) - y(d.kcal)}
                          rx="4"
                          className={styles[`${tone}Stroke`]}
                          fill={`url(#${id}-${tone})`}
                        />
                      )}
                    </>
                  )}
                  <text x={x + BW / 2} y={H - 6} textAnchor="middle">
                    {d.day}
                  </text>
                </g>
              );
            })}
            <line
              x1={L}
              x2={W}
              y1={y(target)}
              y2={y(target)}
              className={styles.target}
            />
          </svg>
          <div className={styles.legend}>
            <span>
              <i className={`${styles.sw} ${styles.green}`} />
              Eaten
            </span>
            <span>
              <i className={`${styles.sw} ${styles.hatch}`} />
              Planned
            </span>
            <span>
              <i className={`${styles.sw} ${styles.orange}`} />
              Over target ▲
            </span>
            <span>{`- - Target ${n(target)} kcal`}</span>
          </div>
          {empty && (
            <p className={styles.hint}>
              Nothing planned or eaten this week yet.
            </p>
          )}
          {tipDay && (
            <p className={styles.tipRow}>
              <span role="tooltip" className={styles.tip}>
                {`${tipDay.day} · ${tipDay.kcal} kcal${mixed(tipDay) ? ` · ${parts(tipDay, n)}` : ""}${tipDay.kcal > target ? ` · ▲ +${tipDay.kcal - target} over` : ""}`}
              </span>
            </p>
          )}
        </>
      )}
    </div>
  );
}
