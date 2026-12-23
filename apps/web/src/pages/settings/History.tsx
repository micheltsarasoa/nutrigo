import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { fullDate, shortDate } from "../shared/dates.ts";
import { type MenuItem, MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { SplitBar } from "../shared/SplitBar.tsx";
import type { Version } from "./api.ts";
import card from "./Card.module.css";
import { NOTES } from "./demo.ts";
import { signed } from "./draft.ts";
import styles from "./History.module.css";
import { PageCard } from "./PageCard.tsx";
import { macrosText } from "./Presets.tsx";

/** "2026-10-20", on this computer's clock. */
export const dayOf = (moment: string) =>
  new Date(moment).toLocaleDateString("en-CA");
const timeOf = (moment: string) =>
  new Date(moment).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

type Props = {
  /** The latest first. Null while they load. */
  versions: Version[] | null;
  failed: boolean;
  onRetry: () => void;
  onRestore: (version: Version) => void;
  menuOf: (version: Version, isCurrent: boolean) => MenuItem[];
};

export function History({
  versions,
  failed,
  onRetry,
  onRestore,
  menuOf,
}: Props) {
  const number = useNumber();
  const first = versions?.at(-1);
  return (
    <PageCard
      icon="history"
      title="Target history"
      sub={
        first
          ? `${plural(versions!.length, "version")} since ${shortDate(dayOf(first.savedAt))} · restore any of them`
          : "Every save is kept. Restore any version."
      }
    >
      {first && <Curve versions={versions!} />}
      <ol className={styles.tl}>
        {versions?.map((version, i) => {
          const isCurrent = i === 0;
          const before = versions[i + 1];
          const change = before && version.kcal - before.kcal;
          const day = dayOf(version.savedAt);
          const note = NOTES[version.savedAt];
          return (
            <li
              key={version.id}
              className={`${styles.tlIt} ${isCurrent ? styles.isCurrent : ""}`}
            >
              <span className={styles.tlDot} aria-hidden="true" />
              <div className={styles.tlB}>
                <div className={styles.tlTop}>
                  <b>{fullDate(day)}</b>
                  <small>{timeOf(version.savedAt)}</small>
                  {isCurrent && (
                    <span className={`${ui.pill} ${card.pillCur}`}>
                      Current
                    </span>
                  )}
                </div>
                {note && <p className={styles.tlNote}>{note}</p>}
                <div className={styles.tlVals}>
                  <b>
                    {number(version.kcal)}
                    <small>kcal</small>
                  </b>
                  <SplitBar
                    className={styles.split}
                    nutrition={{
                      carbs: version.carbs ?? 0,
                      protein: version.protein ?? 0,
                      fat: version.fat ?? 0,
                    }}
                  />
                  <span>{macrosText(version, number)}</span>
                  {change !== undefined && (
                    <span
                      className={`${styles.dk2} ${change > 0 ? styles.up : change < 0 ? styles.down : styles.eq}`}
                    >
                      {change > 0 ? "▲ " : change < 0 ? "▼ " : ""}
                      {signed(change, number)} kcal
                    </span>
                  )}
                </div>
              </div>
              <div className={styles.tlActs}>
                {!isCurrent && (
                  <button
                    type="button"
                    className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm} ${styles.btn}`}
                    aria-label={`Restore ${number(version.kcal)} kcal from ${shortDate(day)}`}
                    onClick={() => onRestore(version)}
                  >
                    <Icon name="undo" />
                    Restore
                  </button>
                )}
                <MenuButton
                  className={ui.iconBtn}
                  label={`More for ${shortDate(day)}`}
                  title={shortDate(day)}
                  items={menuOf(version, isCurrent)}
                >
                  <Icon name="more" />
                </MenuButton>
              </div>
            </li>
          );
        })}
        {(failed || versions?.length === 0) && (
          <li className={styles.tlEmpty}>
            {failed ? (
              <Failed onRetry={onRetry}>Couldn’t load the history.</Failed>
            ) : (
              "No history yet."
            )}
          </li>
        )}
      </ol>
    </PageCard>
  );
}

const Failed = ({
  onRetry,
  children,
}: {
  onRetry: () => void;
  children: ReactNode;
}) => (
  <span role="alert">
    {children}{" "}
    <button type="button" className={ui.linkSm} onClick={onRetry}>
      Try again
    </button>
  </span>
);

const HEIGHT = 84;
const PAD = { left: 30, right: 8, top: 10, bottom: 18 };
const DAY = 86_400_000;

/** The kcal target over time, in steps. */
function Curve({ versions }: { versions: Version[] }) {
  const number = useNumber();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return; // tests
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, entry!.contentRect.width)),
    );
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const now = Date.now();
  const points = versions
    .map(({ id, savedAt, kcal }) => ({ id, at: Date.parse(savedAt), kcal }))
    .reverse();
  const from = Math.min(points[0]!.at, now - 30 * DAY);
  const all = points.map(({ kcal }) => kcal);
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const x = (at: number) =>
    PAD.left + ((at - from) / (now - from)) * (width - PAD.left - PAD.right);
  const y = (kcal: number) =>
    PAD.top +
    (1 - (kcal - low + 150) / (high - low + 300)) *
      (HEIGHT - PAD.top - PAD.bottom);
  const steps = points
    .map(
      ({ at, kcal }, i) =>
        `${i ? "V" : `M${x(at)},`}${y(kcal)}H${x(points[i + 1]?.at ?? now)}`,
    )
    .join("");
  const floor = HEIGHT - PAD.bottom;
  return (
    <div ref={box} className={styles.spark}>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={`Daily kcal target over time, from ${number(low)} to ${number(high)}`}
      >
        <path
          className={styles.spArea}
          d={`${steps}V${floor}H${x(points[0]!.at)}Z`}
          opacity=".7"
        />
        <path className={styles.spLine} d={steps} />
        {[...new Set([low, high])].map((kcal) => (
          <text key={kcal} className={styles.spLbl} x="0" y={y(kcal) + 4}>
            {number(kcal)}
          </text>
        ))}
        {monthsBetween(from, now).map((month) => (
          <text
            key={+month}
            className={styles.spLbl}
            x={x(+month)}
            y={HEIGHT - 3}
            textAnchor="middle"
          >
            {month.toLocaleDateString("en", { month: "short" })}
          </text>
        ))}
        <line
          className={styles.spNow}
          x1={x(now)}
          x2={x(now)}
          y1={PAD.top - 4}
          y2={floor}
        />
        {points.map(({ id, at, kcal }) => (
          <circle
            key={id}
            className={styles.spDot}
            cx={x(at)}
            cy={y(kcal)}
            r="4.5"
          />
        ))}
      </svg>
    </div>
  );
}

/** The first day of each month in between. */
function monthsBetween(from: number, to: number) {
  const start = new Date(from);
  const months: Date[] = [];
  for (let i = 1; ; i++) {
    const month = new Date(start.getFullYear(), start.getMonth() + i, 1);
    if (+month > to) return months;
    months.push(month);
  }
}
