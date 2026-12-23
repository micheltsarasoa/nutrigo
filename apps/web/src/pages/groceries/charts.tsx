import type { SpendWeek } from "@nutrigo/shared";
import { weekNumberOf } from "../shared/dates.ts";
import styles from "./Insights.module.css";
import { axisTop, spent } from "./spending.ts";
import { useAmounts } from "./use-amounts.ts";

type SpendColumnsProps = {
  weeks: SpendWeek[];
  average: number;
  /** In bold. */
  isoWeek: string;
};

/** One column per week: paid, then hatched for what is only estimated. */
export function SpendColumns({ weeks, average, isoWeek }: SpendColumnsProps) {
  const { money, roundMoney } = useAmounts();
  const box = { left: 46, right: 950, top: 22, bottom: 216 };
  const highest = Math.max(...weeks.map((w) => Math.max(spent(w), w.estimate)));
  const max = axisTop(highest);
  const y = (cents: number) =>
    box.bottom - (cents / max) * (box.bottom - box.top);
  const band = (box.right - box.left) / weeks.length;
  const width = Math.min(46, band * 0.56);
  const across = { x1: box.left, x2: box.right };
  return (
    <svg
      className={styles.chart}
      viewBox="0 0 960 250"
      role="group"
      aria-label={`Weekly spend, last ${weeks.length} weeks`}
    >
      <defs>
        <pattern
          id="hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect className={styles.hatchBg} width="6" height="6" />
          <line className={styles.hatchLn} y2="6" />
        </pattern>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => {
        const cents = (max / 4) * i;
        return (
          <g key={i}>
            <line
              className={styles.cg}
              {...across}
              y1={y(cents)}
              y2={y(cents)}
            />
            <text
              className={styles.cax}
              x={box.left - 8}
              y={y(cents) + 4}
              textAnchor="end"
            >
              {roundMoney(cents)}
            </text>
          </g>
        );
      })}
      <line
        className={styles.cAvg}
        {...across}
        y1={y(average)}
        y2={y(average)}
      />
      {weeks.map((week, i) => {
        const { paid, unpaid, estimate } = week;
        const start = box.left + band * i;
        const x = start + (band - width) / 2;
        const middle = x + width / 2;
        const gap = paid && unpaid ? 2 : 0; // between the two parts
        const top = y(spent(week)) - gap;
        const isCurrent = week.isoWeek === isoWeek ? styles.isCur : "";
        const name = weekNumberOf(week.isoWeek);
        return (
          <g
            key={week.isoWeek}
            className={`${styles.cbar} ${isCurrent}`}
            role="img"
            aria-label={`Week ${name}: paid ${money(paid)}${unpaid ? `, about ${money(unpaid)} still estimated` : ""}, estimate ${money(estimate)}`}
          >
            <rect
              className={styles.cHit}
              x={start}
              y={box.top}
              width={band}
              height={228}
            />
            {unpaid > 0 ? (
              <>
                <rect
                  className={styles.cPaid}
                  x={x}
                  y={y(paid)}
                  width={width}
                  height={box.bottom - y(paid)}
                />
                <path
                  className={styles.cHatch}
                  d={roundTop(x, top, width, y(paid) - gap)}
                />
              </>
            ) : (
              <path
                className={styles.cPaid}
                d={roundTop(x, top, width, box.bottom)}
              />
            )}
            {!week.inProgress && (
              <line
                className={styles.cEstm}
                x1={x - 4}
                x2={x + width + 4}
                y1={y(estimate)}
                y2={y(estimate)}
              />
            )}
            <text
              className={`${styles.cval} ${isCurrent}`}
              x={middle}
              y={Math.min(top, y(estimate)) - 7}
              textAnchor="middle"
            >
              {roundMoney(spent(week))}
            </text>
            <text
              className={`${styles.cx} ${isCurrent}`}
              x={middle}
              y={238}
              textAnchor="middle"
            >
              W{name}
              {week.inProgress && " · now"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A column with round top corners, from `top` down to `bottom`. */
const roundTop = (x: number, top: number, width: number, bottom: number) =>
  `M${x} ${bottom}V${top + 4}a4 4 0 0 1 4-4h${width - 8}a4 4 0 0 1 4 4V${bottom}z`;

type LineChartProps = {
  label: string;
  /** Under the line: one of two is written. */
  names: string[];
  /** In cents. */
  values: number[];
};

export function LineChart({ label, names, values }: LineChartProps) {
  const { money, roundMoney } = useAmounts();
  const box = { left: 44, right: 284, top: 16, bottom: 124 };
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const margin = (highest - lowest) * 0.25 || 10;
  const from = Math.max(0, lowest - margin);
  const to = highest + margin;
  const last = values.length - 1;
  const x = (i: number) =>
    box.left + ((box.right - box.left) * i) / Math.max(1, last);
  const y = (cents: number) =>
    box.bottom - ((cents - from) / (to - from)) * (box.bottom - box.top);
  const points = values.map((value, i) => `${x(i)},${y(value)}`).join(" ");
  const now = values[last]!;
  const isUp = now > (values[last - 1] ?? now);
  return (
    <figure className={styles.lc}>
      <figcaption>
        {label}
        <b>{money(now)}</b>
        {last > 0 && (
          <small className={isUp ? styles.up : styles.down}>
            {isUp ? "▲" : "▼"} vs {names[last - 1]}
          </small>
        )}
      </figcaption>
      <svg
        className={styles.chart}
        viewBox="0 0 330 150"
        role="img"
        aria-label={`${label}: ${values.map((value, i) => `${names[i]} ${money(value)}`).join(", ")}`}
      >
        {[from, (from + to) / 2, to].map((cents) => (
          <g key={cents}>
            <line
              className={styles.cg}
              x1={box.left}
              x2={box.right}
              y1={y(cents)}
              y2={y(cents)}
            />
            <text
              className={styles.cax}
              x={box.left - 6}
              y={y(cents) + 4}
              textAnchor="end"
            >
              {roundMoney(cents)}
            </text>
          </g>
        ))}
        <polyline
          className={styles.lcArea}
          points={`${box.left},${box.bottom} ${points} ${x(last)},${box.bottom}`}
        />
        <polyline className={styles.lcLine} points={points} />
        {values.map((value, i) => (
          <circle
            key={names[i]}
            className={`${styles.lcDot} ${i === last ? styles.isLast : ""}`}
            cx={x(i)}
            cy={y(value)}
            r={i === last ? 5 : 3.6}
          />
        ))}
        <text className={styles.lcEnd} x={x(last) + 9} y={y(now) + 4}>
          {money(now)}
        </text>
        {names.map(
          (name, i) =>
            (i % 2 === 1 || i === last) && (
              <text
                key={name}
                className={styles.cx}
                x={x(i)}
                y={142}
                textAnchor="middle"
              >
                {name}
              </text>
            ),
        )}
      </svg>
    </figure>
  );
}
