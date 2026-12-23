import { weekDays } from "@nutrigo/shared";
import { shortDate, weekNumberOf, weekRange } from "../shared/dates.ts";
import styles from "./Hero.module.css";
import type { Totals } from "./list.ts";
import { useAmounts } from "./use-amounts.ts";
import { builtAt } from "./built-at.ts";

type Props = {
  isoWeek: string;
  generatedAt: string;
  totals: Totals;
  /** The foods at home. */
  atHome: number;
};

/** The list as a till receipt: one line per aisle. */
export function Receipt({ isoWeek, generatedAt, totals, atHome }: Props) {
  const { amount, money } = useAmounts();
  const built = builtAt(generatedAt);
  return (
    <div
      className={styles.receipt}
      aria-label="Receipt view of this week's list"
    >
      <div className={styles.rcPaper}>
        <div className={styles.rcBrand}>
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <rect className={styles.t} width="36" height="36" rx="11" />
            <path className={styles.r} d="M18 8.5a9.5 9.5 0 1 1-9.1 6.8" />
            <circle className={styles.d} cx="8.9" cy="15.3" r="2.6" />
          </svg>
          <span>
            NUTRIGO<small>Liste de courses</small>
          </span>
        </div>
        <p className={styles.rcMeta}>
          {`Week ${weekNumberOf(isoWeek)} · ${weekRange(weekDays(isoWeek))}`.toUpperCase()}
          <br />
          {`Built ${shortDate(built.date)} ${built.time}`.toUpperCase()}
        </p>
        <div className={styles.rcDash} />
        {totals.aisles.map((aisle) => (
          <div key={aisle.key} className={styles.rcRow}>
            <span>
              {aisle.short}{" "}
              <em>
                {aisle.bought}/{aisle.count}
              </em>
            </span>
            <i />
            <b>{amount(aisle.estimate)}</b>
          </div>
        ))}
        <div className={styles.rcDash} />
        <div className={`${styles.rcRow} ${styles.rcTot}`}>
          <span>ESTIMATE</span>
          <i />
          <b>~{money(totals.estimate)}</b>
        </div>
        <div className={styles.rcRow}>
          <span>PAID SO FAR</span>
          <i />
          <b>{money(totals.paid)}</b>
        </div>
        <div className={`${styles.rcRow} ${styles.rcLeft}`}>
          <span>STILL TO BUY</span>
          <i />
          <b>~{money(totals.left)}</b>
        </div>
        <p className={styles.rcSmall}>
          {totals.unpriced > 0 &&
            `Estimate excludes ${totals.unpriced} unpriced · `}
          {atHome} at home
        </p>
        <Barcode seed={isoWeek + totals.bought} />
        <p className={styles.rcThanks}>
          {totals.bought} / {totals.toBuy} IN THE BASKET
          {totals.isDone && " · MERCI !"}
        </p>
        {totals.isDone && <span className={styles.rcStamp}>PAID</span>}
      </div>
    </div>
  );
}

/** Bars that look random and change with each item bought. */
function Barcode({ seed }: { seed: string }) {
  let end = 0;
  const bars = Array.from({ length: 23 }, (_, i) => {
    const mix = hash(seed + i);
    const bar = { x: end, width: 1 + (mix % 3), height: i % 5 === 0 ? 34 : 30 };
    end += bar.width + 1 + ((mix >> 4) % 4);
    return bar;
  });
  return (
    <svg
      className={styles.rcBar}
      viewBox={`0 0 ${end} 34`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {bars.map((bar) => (
        <rect key={bar.x} {...bar} />
      ))}
    </svg>
  );
}

const hash = (text: string) =>
  [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1_000_003, 7);
