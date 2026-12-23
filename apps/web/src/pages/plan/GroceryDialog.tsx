import { GroceryPreview, type GroceryScope, weekDays } from "@nutrigo/shared";
import { useState } from "react";
import { useEUR, useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { weekNumberOf, weekRange } from "../shared/dates.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { plural } from "../shared/plural.ts";
import { useApi } from "../shared/use-api.ts";
import styles from "./Dialogs.module.css";

type Props = {
  isoWeek: string;
  today: string;
  onBuilt: () => void;
  onClose: () => void;
};

/** In the order of a shop: fresh food first. */
const CATEGORIES = [
  "veggies",
  "fruits",
  "protein",
  "dairy",
  "grains",
  "others",
] as const;

const costOf = (items: GroceryPreview["items"]) =>
  items.reduce((sum, item) => sum + (item.estCostCents ?? 0), 0);

/** What the week's grocery list will hold, before it is built. */
export function GroceryDialog({ isoWeek, today, onBuilt, onClose }: Props) {
  const number = useNumber();
  const money = useEUR();
  const days = weekDays(isoWeek);
  const isPast = days[6]! < today;
  const [scope, setScope] = useState<GroceryScope>(
    days.includes(today) ? "remaining" : "week",
  );
  const url = `/api/shopping-lists/${isoWeek}`;
  const { data, failed } = useApi(
    `${url}/preview?scope=${scope}`,
    GroceryPreview,
  );
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function build() {
    setSaving(true);
    try {
      const res = await fetch(`${url}/generate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: data!.mode, scope }),
      });
      if (!res.ok) throw new Error();
      onBuilt();
    } catch {
      setProblem(
        "Couldn’t build the list. Check the connection and try again.",
      );
      setSaving(false);
    }
  }

  const items = (data?.items.filter((item) => !item.atHome) ?? []).toSorted(
    (a, b) => (b.estCostCents ?? 0) - (a.estCostCents ?? 0),
  );
  const categories = CATEGORIES.map((category) => {
    const inIt = items.filter((item) => item.category === category);
    return { category, count: inIt.length, cost: costOf(inIt) };
  }).filter(({ count }) => count);
  const most = Math.max(...categories.map(({ cost }) => cost), 1);
  const noPrice = items.filter((item) => item.estCostCents === null);
  return (
    <Dialog
      className={`${form.isSm} ${styles.dlg}`}
      icon="groceries"
      title="Build grocery list"
      sub={`Week ${weekNumberOf(isoWeek)} · ${weekRange(days)}`}
      action={{
        label: "Build the list",
        icon: "check",
        disabled: !items.length || saving,
      }}
      problem={problem}
      onSubmit={build}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        <div className={form.seg} role="group" aria-label="Which days">
          <button
            type="button"
            aria-pressed={scope === "remaining"}
            disabled={isPast}
            onClick={() => setScope("remaining")}
          >
            From today
          </button>
          <button
            type="button"
            aria-pressed={scope === "week"}
            onClick={() => setScope("week")}
          >
            Whole week
          </button>
        </div>
        <div className={styles.gkpis}>
          <div className={styles.gkpi}>
            <span>Items</span>
            <b>{number(items.length)}</b>
          </div>
          <div className={styles.gkpi}>
            <span>Meals</span>
            <b>{number(data?.meals ?? 0)}</b>
          </div>
          <div
            className={`${styles.gkpi} ${styles.gkpiHero}`}
            data-surface="hero"
          >
            <span>Estimate</span>
            <b>~{money(costOf(items))}</b>
          </div>
        </div>
        {data?.mode === "regenerate" && (
          <p className={styles.gnote}>
            This week already has a list: {data.added} added, {data.changed}{" "}
            changed, {data.removed} removed. What you bought stays.
          </p>
        )}
        <div className={styles.gcats}>
          {categories.map(({ category, count, cost }) => (
            <div key={category} className={styles.gcat}>
              <FoodThumb category={category} size="sm" />
              <span>
                {category[0]!.toUpperCase() + category.slice(1)}
                <i>
                  <s style={{ width: `${(cost / most) * 100}%` }} />
                </i>
              </span>
              <small>{plural(count, "item")}</small>
              <b>{money(cost)}</b>
            </div>
          ))}
        </div>
        <ul className={styles.glist} aria-label="Items" tabIndex={0}>
          {items.map((item) => (
            <li key={`${item.label} ${item.unit}`} className={styles.gitem}>
              <FoodThumb category={item.category} size="xs" />
              <span>{item.label}</span>
              <small>
                {item.quantity !== null &&
                  `${number(Math.round(item.quantity))} ${item.unit ?? ""}`}
              </small>
              <b>
                {item.estCostCents === null ? "–" : money(item.estCostCents)}
              </b>
            </li>
          ))}
          {!items.length && (
            <li className={styles.gitem}>
              <span />
              <span>
                {data || failed
                  ? "Nothing left to buy for these days."
                  : "Loading…"}
              </span>
            </li>
          )}
        </ul>
        <p className={styles.gnote}>
          Fridge stock saves {money(data?.savedCents ?? 0)}. Eaten meals
          excluded. Whole packs only.
          {noPrice.length > 0 &&
            ` The estimate excludes ${plural(noPrice.length, "item")} without a price (${noPrice.map((item) => item.label).join(", ")}).`}
        </p>
      </div>
    </Dialog>
  );
}
