import type { Macros, Targets } from "@nutrigo/shared";
import { type CSSProperties, type ReactNode, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { longWeekday, shortDate, weekday, weekRange } from "../shared/dates.ts";
import { percent } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { placeTip } from "../shared/place-tip.ts";
import { Rich } from "../shared/Rich.tsx";
import tips from "../shared/Tip.module.css";
import { TipMacros } from "../shared/Tip.tsx";
import type { WeekDays } from "./api.ts";
import card from "./Card.module.css";
import {
  isComplete,
  isSame,
  KEYS,
  NAMES,
  type Values,
  valuesOf,
} from "./draft.ts";
import {
  averageOf,
  coverageLevel,
  impactText,
  statsOf,
  statusOf,
} from "./impact.ts";
import styles from "./Impact.module.css";
import { PageCard } from "./PageCard.tsx";

/** What each day counts: eaten in the past, planned from today. */
export const kcalDays = (days: WeekDays): Macros[] =>
  days.map(({ isPast, eaten, planned }) => (isPast ? eaten : planned));

type Props = {
  /** Null while it loads. */
  days: WeekDays | null;
  failed: boolean;
  onRetry: () => void;
  weekNumber: number;
  today: string;
  /** The draft, or the values in preview. */
  values: Values;
  preview?: string;
  saved: Targets | null;
};

/** The week against the draft and the saved targets: a chart, four figures and a table. */
export function Impact(props: Props) {
  const { days, failed, onRetry, weekNumber, preview } = props;
  const [against, setAgainst] = useState<"draft" | "saved">("draft");
  return (
    <PageCard
      icon="calendar"
      title={`Impact on week ${weekNumber}`}
      sub={
        days
          ? `${weekRange(days.map(({ date }) => date))} · ${partsOf(days)} · ${preview ? `preview “${preview}”` : "draft"} against saved`
          : "Your draft against this week’s meals"
      }
      side={
        <div
          className={`${form.seg} ${card.seg}`}
          role="group"
          aria-label="Colour the week against"
        >
          {(["draft", "saved"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={against === key}
              onClick={() => setAgainst(key)}
            >
              {key === "draft" ? "Draft" : "Saved"}
            </button>
          ))}
        </div>
      }
    >
      {failed ? (
        <div className={styles.imEmpty} role="alert">
          <Icon name="alert" />
          <span>Couldn’t load this week’s meals.</span>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
            onClick={onRetry}
          >
            Try again
          </button>
        </div>
      ) : (
        days && <Week {...props} days={days} against={against} />
      )}
    </PageCard>
  );
}

/** "Mon–Thu eaten, Fri–Sun planned" */
function partsOf(days: WeekDays) {
  const part = (isPast: boolean, name: string) => {
    const [first, ...others] = days.filter((day) => day.isPast === isPast);
    if (!first) return [];
    const last = others.at(-1);
    return [
      `${weekday(first.date)}${last ? `–${weekday(last.date)}` : ""} ${name}`,
    ];
  };
  return [...part(true, "eaten"), ...part(false, "planned")].join(", ");
}

function Week({
  days,
  weekNumber,
  today,
  values: draft,
  preview,
  saved: savedTargets,
  against,
}: Props & { days: WeekDays; against: "draft" | "saved" }) {
  const number = useNumber();
  /** The day pointed at, and its column. */
  const [tip, setTip] = useState<{ day: number; column: Element } | null>(null);
  const figures = kcalDays(days);
  const saved = valuesOf(savedTargets);
  const hasDraft = isComplete(draft);
  const hasSaved = isComplete(saved);
  if (!hasDraft && !hasSaved)
    return (
      <div className={styles.imEmpty}>
        <Icon name="kcal" />
        <span>
          No targets to compare. Week {weekNumber} has{" "}
          <b>{number(Math.round(averageOf(figures, "kcal")))} kcal</b> a day on
          average; set targets to see how that lands.
        </span>
      </div>
    );
  const targets =
    hasSaved && (against === "saved" || !hasDraft) ? saved : draft;
  const draftName = preview ? "preview" : "draft";
  const name = targets === saved ? "saved" : draftName;
  const hasChanged = hasDraft && hasSaved && !isSame(draft, saved);
  const top =
    Math.ceil(
      (Math.max(
        ...figures.map(({ kcal }) => kcal),
        hasDraft ? draft.kcal * 1.1 : 0,
        hasSaved ? saved.kcal * 1.1 : 0,
      ) *
        1.08) /
        500,
    ) * 500;
  const height = (kcal: number) => `${(kcal / top) * 100}%`;
  const ticks = Array.from({ length: top / 500 + 1 }, (_, i) => i * 500);
  return (
    <>
      <div className={styles.imGrid}>
        <div
          className={styles.imc}
          role="group"
          aria-label="Kcal per day against the targets"
        >
          <div className={styles.imcY} aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} style={{ bottom: height(tick) }}>
                {number(tick)}
              </span>
            ))}
          </div>
          <div className={styles.imcPlot}>
            <div className={styles.imcGrid} aria-hidden="true">
              {ticks.map((tick) => (
                <i key={tick} style={{ bottom: height(tick) }} />
              ))}
            </div>
            <span
              className={styles.imcBand}
              style={{
                bottom: height(targets.kcal * 0.9),
                height: height(targets.kcal * 0.2),
              }}
              aria-hidden="true"
            />
            {hasDraft && (
              <span
                className={`${styles.imcLine} ${styles.isDraft}`}
                style={{ bottom: height(draft.kcal) }}
              >
                <span>
                  {preview
                    ? "Preview"
                    : hasSaved && !hasChanged
                      ? "Target"
                      : "Draft"}{" "}
                  {number(Math.round(draft.kcal))}
                </span>
              </span>
            )}
            {hasSaved && Math.round(draft.kcal) !== saved.kcal && (
              <span
                className={`${styles.imcLine} ${styles.isSaved}`}
                style={{ bottom: height(saved.kcal) }}
              >
                <span>Saved {number(saved.kcal)}</span>
              </span>
            )}
            <div className={styles.imcCols}>
              {days.map(({ date, isPast }, i) => {
                const { kcal } = figures[i]!;
                const status = statusOf(kcal, targets.kcal);
                const looks = [
                  styles.icol,
                  !isPast && styles.isPlan,
                  date === today && styles.isToday,
                  status === "over" && styles.isOver,
                  status === "under" && styles.isUnder,
                ];
                const figure = number(Math.round(kcal));
                const showTip = (event: { currentTarget: Element }) =>
                  setTip({ day: i, column: event.currentTarget });
                return (
                  <div
                    key={date}
                    className={looks.filter(Boolean).join(" ")}
                    role="img"
                    tabIndex={0}
                    onPointerEnter={showTip}
                    onPointerLeave={() => setTip(null)}
                    onFocus={showTip}
                    onBlur={() => setTip(null)}
                    aria-label={`${longWeekday(date)}: ${figure} kcal ${isPast ? "eaten" : "planned"}, ${status === "ok" ? "on" : status} the ${name} target`}
                  >
                    <span
                      className={styles.icolBar}
                      style={{ height: height(kcal) }}
                    >
                      <span className={styles.icolV}>
                        {status === "over"
                          ? "▲ "
                          : status === "under"
                            ? "▼ "
                            : ""}
                        {figure}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className={styles.imcX} aria-hidden="true">
            {days.map(({ date }) => (
              <span
                key={date}
                className={date === today ? styles.isToday : undefined}
              >
                {weekday(date)}
                <small>
                  {date === today ? "today" : shortDate(date).split(" ")[1]}
                </small>
              </span>
            ))}
          </div>
          <div className={styles.imcLeg}>
            <span>
              <i />
              Eaten
            </span>
            <span>
              <i className={styles.p} />
              Planned
            </span>
            <span>
              <i className={styles.o} />
              Over by 10%+
            </span>
            <span>
              <i className={styles.b} />
              ±10% of the {name} target
            </span>
            <span>
              <i className={styles.d} />
              {preview ? "Preview" : "Draft"}
            </span>
            {hasSaved && (
              <span>
                <i className={styles.s} />
                Saved
              </span>
            )}
          </div>
        </div>
        <Figures days={figures} draft={draft} saved={saved}>
          <Rich
            text={impactText(
              figures,
              draft,
              saved,
              draftName,
              weekNumber,
              number,
            )}
          />
        </Figures>
      </div>
      {tip && (
        <DayTip
          key={tip.day}
          anchor={tip.column}
          day={days[tip.day]!}
          today={today}
          targets={targets}
        />
      )}
      <Coverage days={days} today={today} targets={targets} name={name} />
    </>
  );
}

type DayTipProps = {
  anchor: Element;
  day: WeekDays[number];
  today: string;
  targets: Values;
};

/** The macros of a day, over its column. */
function DayTip({ anchor, day, today, targets }: DayTipProps) {
  const number = useNumber();
  const figures = kcalDays([day])[0]!;
  const status = statusOf(figures.kcal, targets.kcal);
  const flag = {
    ok: { text: "On target", look: "" },
    over: { text: "▲ Over", look: styles.isOver },
    under: { text: "▼ Under", look: styles.isUnder },
  }[status];
  return (
    <div
      ref={(node) => {
        if (node) placeTip(node, anchor, true);
      }}
      popover="manual"
      role="tooltip"
      className={`${ui.page} ${tips.tip} ${styles.tip}`}
    >
      <div className={tips.tipHead}>
        <b>
          {longWeekday(day.date)} {shortDate(day.date).slice(4)}
        </b>
        <span className={`${styles.tipFlag} ${flag.look}`}>{flag.text}</span>
      </div>
      <div className={tips.tipK}>
        <b>{number(Math.round(figures.kcal))}</b>
        <span>
          of {number(Math.round(targets.kcal))} kcal ·{" "}
          {day.isPast
            ? "eaten"
            : day.date === today
              ? "today, planned"
              : "planned"}
        </span>
      </div>
      <TipMacros
        nutrition={figures}
        targets={targets}
        text={(grams, goal) =>
          `${number(Math.round(grams))} / ${number(Math.round(goal ?? 0))} g`
        }
      />
    </div>
  );
}

type FiguresProps = {
  days: Macros[];
  draft: Values;
  saved: Values;
  /** The sentence under them. */
  children: ReactNode;
};

/** Four figures, "before → after" when the draft changes them. */
function Figures({ days, draft, saved, children }: FiguresProps) {
  const next = statsOf(days, draft);
  const before = statsOf(days, saved);
  const now = (next ?? before)!;
  const old = before ?? now;
  const distance = (share: number) => Math.abs(Math.round(share * 100) - 100);
  const rows = [
    {
      name: "Days on target (±10%)",
      from: old.ok,
      to: now.ok,
      gain: now.ok - old.ok,
      unit: "of 7",
    },
    {
      name: "Days over",
      from: old.over,
      to: now.over,
      gain: old.over - now.over,
    },
    {
      name: "Days under",
      from: old.under,
      to: now.under,
      gain: old.under - now.under,
    },
    {
      name: "Average day vs target",
      from: percent(old.coverage.kcal, 1),
      to: percent(now.coverage.kcal, 1),
      gain: distance(old.coverage.kcal) - distance(now.coverage.kcal),
    },
  ];
  return (
    <div className={styles.imk}>
      <dl>
        {rows.map(({ name, from, to, gain, unit }) => (
          <div
            key={name}
            className={`${styles.imkRow} ${from === to ? "" : gain > 0 ? styles.isBetter : styles.isWorse}`}
          >
            <dt>{name}</dt>
            <dd>
              {from !== to && (
                <>
                  <s>{from}</s>
                  <Icon name="arrow" />
                </>
              )}
              <b>{to}</b>
              {unit && <small>{unit}</small>}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.imkIns}>
        <Icon name="spark" />
        <span>{children}</span>
      </p>
    </div>
  );
}

const LEVELS = [
  { level: "lo2", name: "Under 75%" },
  { level: "lo", name: "75–90%" },
  { level: "ok", name: "90–110%" },
  { level: "hi", name: "110–125%" },
  { level: "hi2", name: "Over 125%" },
];

type CoverageProps = {
  days: WeekDays;
  today: string;
  targets: Values;
  /** What the targets are called. */
  name: string;
};

function Coverage({ days, today, targets, name }: CoverageProps) {
  const number = useNumber();
  const figures = kcalDays(days);
  const cell = (share: number) =>
    Number.isFinite(share) ? percent(share, 1) : "–";
  return (
    <div className={styles.cov}>
      <div className={styles.covH}>
        <div>
          <h3>Coverage, day by day</h3>
          <p>Planned or eaten, as a share of the {name} target</p>
        </div>
      </div>
      <table className={styles.covt}>
        <thead>
          <tr>
            <th scope="col">
              <span className={ui.srOnly}>Nutrient</span>
            </th>
            {days.map(({ date }) => (
              <th
                key={date}
                scope="col"
                className={date === today ? styles.isToday : undefined}
              >
                {weekday(date)}
              </th>
            ))}
            <th scope="col" className={styles.avg}>
              Week
            </th>
          </tr>
        </thead>
        <tbody>
          {KEYS.map((key) => {
            const average = averageOf(figures, key) / targets[key];
            return (
              <tr key={key}>
                <th scope="row">
                  <span>
                    <i style={{ "--c": `var(--${key})` } as CSSProperties} />
                    {NAMES[key]}
                  </span>
                </th>
                {days.map(({ date }, i) => {
                  const value = figures[i]![key];
                  const share = value / targets[key];
                  return (
                    <td
                      key={date}
                      className={styles[coverageLevel(share)]}
                      title={`${longWeekday(date)}: ${number(Math.round(value))}${key === "kcal" ? " kcal" : " g"} of ${number(Math.round(targets[key]))}`}
                    >
                      {cell(share)}
                    </td>
                  );
                })}
                <td
                  className={`${styles.avg} ${styles[coverageLevel(average)] ?? ""}`}
                >
                  {cell(average)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={styles.covLeg}>
        {LEVELS.map(({ level, name }) => (
          <span key={level}>
            <i style={{ background: `var(--cov-${level})` }} />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
