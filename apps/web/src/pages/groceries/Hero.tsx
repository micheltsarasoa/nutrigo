import {
  type Category,
  type ShoppingItem,
  type ShoppingList,
  weekDays,
} from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { relativeWeek, weekNumberOf, weekRange } from "../shared/dates.ts";
import { percent } from "../shared/day.ts";
import hero from "../shared/hero.module.css";
import { plural } from "../shared/plural.ts";
import { Rich } from "../shared/Rich.tsx";
import { type Advice, adviceFor } from "./advice.ts";
import styles from "./Hero.module.css";
import type { Totals } from "./list.ts";
import { Receipt } from "./Receipt.tsx";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  list: ShoppingList;
  items: ShoppingItem[];
  totals: Totals;
  /** The foods at home. */
  atHome: number;
  /** Last week's, or null without a list. */
  before: Totals | null;
  thisWeek: string;
  category: Category | null;
  onCategory: (category: Category | null) => void;
  onAdvice: (action: Advice["action"]) => void;
};

/** The green card: the receipt, the basket and where the money goes. */
export function Hero({
  list,
  items,
  totals,
  atHome,
  before,
  thisWeek,
  category,
  onCategory,
  onAdvice,
}: Props) {
  const { isoWeek } = list;
  const isPast = isoWeek < thisWeek;
  const advice = adviceFor(items, isPast, useAmounts());
  const days = weekDays(isoWeek);
  const when = relativeWeek(days[0]!, weekDays(thisWeek)[0]!).toLowerCase();
  return (
    <section
      className={styles.ghero}
      data-surface="hero"
      aria-labelledby="hero-title"
    >
      <div
        className={`${hero.heroAura} ${styles.heroAura}`}
        aria-hidden="true"
      />
      <div className={styles.rcwrap}>
        <Receipt
          isoWeek={isoWeek}
          generatedAt={list.generatedAt}
          totals={totals}
          atHome={atHome}
        />
      </div>
      <div className={styles.rheroBody}>
        <div>
          <p className={hero.eyebrow}>
            Week {weekNumberOf(isoWeek)} · {when} · {weekRange(days)}
          </p>
          <Title totals={totals} isPast={isPast} />
        </div>
        <Basket totals={totals} />
        <Figures
          totals={totals}
          before={before}
          weekBefore={weekNumberOf(isoWeek) - 1}
        />
        <AisleMix totals={totals} picked={category} onPick={onCategory} />
        <div className={`${hero.insight} ${styles.insight}`}>
          <span className={hero.insightIc} aria-hidden="true">
            <Icon name="spark" />
          </span>
          <p className={hero.insightText}>
            <Rich text={advice.text} />
          </p>
          <button
            type="button"
            className={hero.insightBtn}
            onClick={() => onAdvice(advice.action)}
          >
            {advice.label}
          </button>
        </div>
      </div>
    </section>
  );
}

function Title({ totals, isPast }: { totals: Totals; isPast: boolean }) {
  const { money } = useAmounts();
  const { toBuy, bought, estimate, left, paid } = totals;
  const items = (n: number) => plural(n, "item");
  return (
    <h2 className={hero.heroTitle} id="hero-title">
      {!toBuy
        ? "Nothing left to buy."
        : totals.isDone
          ? `All ${items(toBuy)} bought. You paid ${money(paid)}.`
          : isPast
            ? `${bought} of ${toBuy} bought, ${items(toBuy - bought)} skipped. You paid ${money(paid)}.`
            : bought === 0
              ? `${items(toBuy)} to buy, about ${money(estimate)}.`
              : `${bought} of ${toBuy} in the basket. About ${money(left)} left to buy.`}
    </h2>
  );
}

const RING = 2 * Math.PI * 34;

function Basket({ totals }: { totals: Totals }) {
  const { money, signedPercent } = useAmounts();
  const { toBuy, bought, paid, left, estimate, estimateOfPaid } = totals;
  const whole = Math.max(estimate, paid + left, 1);
  const width = (cents: number) => `${(cents / whole) * 100}%`;
  return (
    <div className={styles.basket}>
      <div
        className={styles.bkRing}
        role="progressbar"
        aria-label="Shopping progress"
        aria-valuenow={bought}
        aria-valuemin={0}
        aria-valuemax={toBuy}
      >
        <svg viewBox="0 0 84 84" aria-hidden="true">
          <circle className={styles.oTrk} cx="42" cy="42" r="34" />
          <circle
            className={styles.bkArc}
            cx="42"
            cy="42"
            r="34"
            strokeDasharray={`${(bought / (toBuy || 1)) * RING} ${RING}`}
          />
        </svg>
        <span>
          <b>{bought}</b>
          <small>of {toBuy}</small>
        </span>
      </div>
      <div className={styles.bkBody}>
        <div className={styles.bkLbls}>
          <span>
            <i className={styles.swPaid} />
            Paid <b>{money(paid)}</b>
          </span>
          <span>
            <i className={styles.swLeft} />
            To buy <b>~{money(left)}</b>
          </span>
          <span className={styles.bkEst}>Estimate ~{money(estimate)}</span>
        </div>
        <div className={styles.bkBar} aria-hidden="true">
          <i className={styles.paid} style={{ width: width(paid) }} />
          <i className={styles.left} style={{ width: width(left) }} />
          <span className={styles.bkMark} style={{ left: width(estimate) }} />
        </div>
        <p className={styles.bkNote}>
          {estimateOfPaid > 0 ? (
            <>
              What you paid ran{" "}
              <b>{signedPercent((paid - estimateOfPaid) / estimateOfPaid)}</b>{" "}
              against its estimate ({plural(totals.priced, "priced item")}).
            </>
          ) : (
            "Enter prices as you tick to compare them with the estimate."
          )}
          {totals.unpriced > 0 &&
            ` Excludes ${plural(totals.unpriced, "unpriced item")}.`}
        </p>
      </div>
    </div>
  );
}

type FiguresProps = {
  totals: Totals;
  before: Totals | null;
  weekBefore: number;
};

function Figures({ totals, before, weekBefore }: FiguresProps) {
  const { amount, money, number, signedPercent } = useAmounts();
  const { priced, paid, estimateOfPaid } = totals;
  /** The change since last week. */
  const change = (
    key: "estimate" | "count" | "kcal",
    text: (n: number) => string,
  ) => {
    if (!before) return "No previous week";
    const by = Math.round(totals[key] - before[key]);
    if (by === 0) return `Same as W${weekBefore}`;
    return `${by > 0 ? "▲" : "▼"} ${text(Math.abs(by))} vs W${weekBefore}`;
  };
  return (
    <dl className={`${hero.kpis} ${styles.gkpis}`}>
      <Figure
        label="Estimated cost"
        colour="--hero-kcal"
        value={`~${amount(totals.estimate)}`}
        unit="€"
        note={change("estimate", money)}
      />
      <Figure
        label="Total items"
        value={number(totals.count)}
        note={change("count", number)}
      />
      <Figure
        label="Total kcal"
        colour="--carbs"
        value={number(totals.kcal)}
        note={change("kcal", number)}
      />
      <Figure
        label="Paid vs estimate"
        colour="--protein"
        value={
          estimateOfPaid
            ? signedPercent((paid - estimateOfPaid) / estimateOfPaid)
                .replace("%", "")
                .trim()
            : "—"
        }
        unit={estimateOfPaid ? "%" : ""}
        note={priced ? `on ${plural(priced, "priced tick")}` : "no prices yet"}
      />
    </dl>
  );
}

type FigureProps = {
  label: string;
  colour?: string;
  value: string;
  unit?: string;
  note: string;
};

const Figure = ({ label, colour, value, unit, note }: FigureProps) => (
  <div className={`${hero.kpi} ${styles.kpi}`}>
    <dt>
      {colour && (
        <i className={styles.sw} style={{ background: `var(${colour})` }} />
      )}
      {label}
    </dt>
    <dd>
      <b>{value}</b>
      {unit && <span>{unit}</span>}
      <small className={styles.kd}>{note}</small>
    </dd>
  </div>
);

type AisleMixProps = {
  totals: Totals;
  picked: Category | null;
  onPick: (category: Category | null) => void;
};

/** The cost of each aisle. A click shows only this aisle in the list. */
function AisleMix({ totals, picked, onPick }: AisleMixProps) {
  const { amount, money } = useAmounts();
  const aisles = totals.aisles.filter(({ cost }) => cost > 0);
  const whole = aisles.reduce((sum, { cost }) => sum + cost, 0);
  return (
    <div className={styles.catmix}>
      <div className={styles.catmixH}>
        <span>Estimate by aisle</span>
        <b>~{money(totals.estimate)}</b>
      </div>
      <div
        className={`${styles.mixbar} ${picked ? styles.hasPick : ""}`}
        role="group"
        aria-label="Show one category"
      >
        {aisles.map(({ key, name, colour, cost }) => (
          <button
            key={key}
            type="button"
            className={colour}
            aria-pressed={picked === key}
            style={{ flexGrow: cost }}
            title={`${name}: ~${money(cost)} (${percent(cost, whole)})`}
            onClick={() => onPick(picked === key ? null : key)}
          >
            <span className={ui.srOnly}>
              {name}: {money(cost)}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.catleg}>
        {aisles.map(({ key, name, colour, cost }) => (
          <span key={key} className={colour}>
            <i />
            {name} <b>{amount(cost)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
