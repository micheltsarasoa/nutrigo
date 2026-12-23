import type { Coverage, GroceryScope } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { weekNumberOf } from "../shared/dates.ts";
import form from "../shared/Dialog.module.css";
import hero from "../shared/hero.module.css";
import { plural } from "../shared/plural.ts";
import drawing from "./fridge.svg";
import { type Row, type Status, STATUSES } from "./fridge.ts";
import styles from "./Hero.module.css";
import { useText } from "./use-text.ts";

const COLOURS = {
  Covered: "var(--green-500)",
  Partial: "var(--carbs)",
  Missing: "var(--protein)",
};
const SCOPES: [GroceryScope, string][] = [
  ["week", "Whole week"],
  ["remaining", "Remaining meals"],
];

type Props = {
  isoWeek: string;
  rows: Row[];
  result: Coverage;
  scope: GroceryScope;
  /** Only this week has meals behind it and meals to come. */
  isThisWeek: boolean;
  onScope: (scope: GroceryScope) => void;
  onStatus: (status: Status) => void;
  onBudget: () => void;
};

/** How much of the week is at home, and what is left to buy. */
export function Hero({
  isoWeek,
  rows,
  result: { meals, needs, cost },
  scope,
  isThisWeek,
  onScope,
  onStatus,
  onBudget,
}: Props) {
  const { money } = useText();
  const segments = STATUSES.map((status) => ({
    status,
    count: rows.filter((row) => row.status === status).length,
    style: { "--seg": COLOURS[status] } as CSSProperties,
  }));
  const needed = segments.reduce((sum, { count }) => sum + count, 0);
  const toBuy = needs.filter((need) => need.toBuy);
  const unpriced = toBuy.filter(({ cents }) => cents === null).length;
  return (
    <section
      className={`${hero.rhero} ${styles.summary}`}
      data-surface="hero"
      aria-labelledby="hero-title"
    >
      <div className={hero.heroAura} aria-hidden="true" />
      <img className={styles.cooler} src={drawing} alt="" />
      <div className={styles.coverage}>
        <p className={hero.eyebrow}>
          Week {weekNumberOf(isoWeek)} ·{" "}
          {scope === "week" ? "Whole week" : "Remaining meals"}
        </p>
        <h2 className={hero.heroTitle} id="hero-title">
          {needed
            ? `${segments[0]!.count} of ${needed} ingredients covered`
            : meals.length
              ? "All meals eaten"
              : "No meals planned"}
        </h2>
        <div className={styles.progress} aria-hidden="true">
          {segments.map(
            ({ status, count, style }) =>
              count > 0 && <i key={status} style={{ ...style, flex: count }} />,
          )}
        </div>
        <div className={styles.legend}>
          {segments.map(({ status, count, style }) => (
            <button
              key={status}
              type="button"
              style={style}
              onClick={() => onStatus(status)}
            >
              <i />
              <b>{count}</b> {status}
            </button>
          ))}
        </div>
        <div
          className={`${form.seg} ${styles.period}`}
          role="group"
          aria-label="Meal plan period"
        >
          {SCOPES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={scope === key}
              disabled={key === "remaining" && !isThisWeek}
              onClick={() => onScope(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.estimate}>
        <p className={hero.eyebrow}>Left to buy</p>
        <div className={styles.amount}>{money(cost.left)}</div>
        <div className={styles.savings}>
          <strong>{money(cost.saved)} saved</strong> with stock
          <small>
            {plural(toBuy.length, "item")} · whole packs
            {unpriced > 0 && ` · ${unpriced} unpriced`}
          </small>
          <button type="button" className={styles.budget} onClick={onBudget}>
            {scope === "week" ? "Whole plan" : "Before stock"} ·{" "}
            {money(cost.whole)} <Icon name="next" />
          </button>
        </div>
        <a
          className={`${hero.insightBtn} ${styles.shop}`}
          href={`/${meals.length ? "groceries" : "plan"}/${isoWeek}`}
        >
          {meals.length ? (
            <>
              <Icon name="groceries" />
              Open groceries
              <Icon name="arrow" />
            </>
          ) : (
            <>
              <Icon name="plan" />
              Plan meals
            </>
          )}
        </a>
      </div>
    </section>
  );
}
