import type { Category, ShoppingItem, SpendWeek } from "@nutrigo/shared";
import { type ReactNode, useId, useState } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { weekNumberOf } from "../shared/dates.ts";
import { percent } from "../shared/day.ts";
import { plural } from "../shared/plural.ts";
import { CATEGORIES } from "../shared/categories.ts";
import { LineChart, SpendColumns } from "./charts.tsx";
import styles from "./Insights.module.css";
import { costOf, packsOf } from "./list.ts";
import {
  costPer1000Kcal,
  costPer100gProtein,
  gapOf,
  mean,
  spent,
} from "./spending.ts";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  /** The last eight, oldest first. */
  weeks: SpendWeek[];
  /** The list on the page. */
  items: ShoppingItem[];
  isoWeek: string;
  onCategory: (category: Category) => void;
  onItem: (item: ShoppingItem) => void;
  onWeek: (isoWeek: string) => void;
};

/** What the groceries cost: five cards, each as a chart or a table. */
export const Insights = ({
  weeks,
  items,
  isoWeek,
  onCategory,
  onItem,
  onWeek,
}: Props) => (
  <section className={styles.ins} aria-labelledby="insights-title">
    <div className={ui.sectionHead}>
      <div>
        <h2 className={ui.sectionTitle} id="insights-title">
          Spending insights
        </h2>
        <p className={ui.sectionSub}>
          Last {plural(weeks.length, "week")} · actual where you entered it,
          otherwise the estimate (hatched)
        </p>
      </div>
    </div>
    <div className={styles.insgrid}>
      <WeeklySpend weeks={weeks} isoWeek={isoWeek} onWeek={onWeek} />
      <ByCategory weeks={weeks} onCategory={onCategory} />
      <Accuracy weeks={weeks} />
      <Biggest items={items} isoWeek={isoWeek} onItem={onItem} />
      <FoodCost weeks={weeks} />
    </div>
  </section>
);

const nameOf = (week: SpendWeek) => `W${weekNumberOf(week.isoWeek)}`;

type CardProps = {
  title: string;
  sub: ReactNode;
  wide?: boolean;
  /** Before the chart and table buttons. */
  actions?: ReactNode;
  table: { head: string[]; rows: string[][]; current?: string };
  /** The chart. */
  children: ReactNode;
};

function Card({ title, sub, wide, actions, table, children }: CardProps) {
  const id = useId();
  const [view, setView] = useState<"chart" | "table">("chart");
  const viewButton = (name: typeof view, icon: IconName, label: string) => (
    <button
      type="button"
      aria-pressed={view === name}
      aria-label={label}
      title={label}
      onClick={() => setView(name)}
    >
      <Icon name={icon} />
    </button>
  );
  const views = (
    <div className={styles.vseg} role="group" aria-label="View">
      {viewButton("chart", "chart", "Chart")}
      {viewButton("table", "table", "Table")}
    </div>
  );
  return (
    <article
      className={`${styles.icard} ${wide ? styles.icardWide : ""}`}
      aria-labelledby={id}
    >
      <header className={styles.icardH}>
        <div>
          <h3 id={id}>{title}</h3>
          <p>{sub}</p>
        </div>
        {actions ? (
          <div className={styles.hdrActs}>
            {actions}
            {views}
          </div>
        ) : (
          views
        )}
      </header>
      <div className={styles.icardB}>
        {view === "chart" ? (
          children
        ) : (
          <div className={styles.vtableWrap}>
            <table className={styles.vtable} aria-label={title}>
              <thead>
                <tr>
                  {table.head.map((name) => (
                    <th key={name}>{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map(([name, ...cells]) => (
                  <tr
                    key={name}
                    className={name === table.current ? styles.isCur : ""}
                  >
                    <th scope="row">{name}</th>
                    {cells.map((cell, i) => (
                      <td key={i}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  );
}

const Note = (props: { icon: IconName; children: ReactNode }) => (
  <p className={styles.icardNote}>
    <Icon name={props.icon} />
    <span>{props.children}</span>
  </p>
);

type WeeklySpendProps = {
  weeks: SpendWeek[];
  isoWeek: string;
  onWeek: (isoWeek: string) => void;
};

function WeeklySpend({ weeks, isoWeek, onWeek }: WeeklySpendProps) {
  const { money, roundMoney, signedMoney } = useAmounts();
  const average = mean(weeks.filter((w) => !w.inProgress).map(spent));
  const last = weeks.at(-1)!;
  return (
    <Card
      wide
      title="Weekly spend"
      sub={
        <>
          {weeks.length}-week average <b>{money(average)}</b>
          {last.inProgress && (
            <>
              {" "}
              · week {weekNumberOf(last.isoWeek)} so far{" "}
              <b>{money(last.paid)}</b> paid + ~{money(last.unpaid)} to go
            </>
          )}
        </>
      }
      table={{
        head: ["Week", "Paid", "Estimate not paid", "Estimate", "Difference"],
        rows: weeks.map((week) => [
          nameOf(week),
          money(week.paid),
          week.unpaid ? `~${money(week.unpaid)}` : "—",
          `~${money(week.estimate)}`,
          week.inProgress
            ? "in progress"
            : signedMoney(week.paid - week.estimateOfPaid),
        ]),
        current: `W${weekNumberOf(isoWeek)}`,
      }}
    >
      <div className={styles.clegend}>
        <span>
          <i className={styles.swPaid} />
          Paid
        </span>
        <span>
          <i className={styles.swHatch} />
          Estimate, not paid yet
        </span>
        <span>
          <i className={styles.swEstm} />
          Estimate for that week
        </span>
        <span>
          <i className={styles.swAvg} />
          {weeks.length}-week average · {roundMoney(average)}
        </span>
      </div>
      <SpendColumns
        weeks={weeks}
        average={average}
        isoWeek={isoWeek}
        onWeek={onWeek}
      />
    </Card>
  );
}

type ByCategoryProps = {
  weeks: SpendWeek[];
  onCategory: (category: Category) => void;
};

const DONUT = 2 * Math.PI * 70;

function ByCategory({ weeks, onCategory }: ByCategoryProps) {
  const { money, roundMoney } = useAmounts();
  const [period, setPeriod] = useState<"week" | "all">("week");
  /** Pointed at, in the ring or in the list. */
  const [pointed, setPointed] = useState<Category | null>(null);
  const point = (key: Category) => ({
    onPointerEnter: () => setPointed(key),
    onPointerLeave: () => setPointed(null),
  });
  const isPointed = (key: Category) => (pointed === key ? styles.isHl : "");
  const last = weeks.at(-1)!;
  const counted = period === "week" ? [last] : weeks;
  let end = 0;
  const slices = CATEGORIES.map((category) => {
    const cents = counted.reduce(
      (sum, week) => sum + week.byCategory[category.key],
      0,
    );
    end += cents;
    return { ...category, cents, start: end - cents };
  }).filter(({ cents }) => cents > 0);
  const whole = end || 1;
  const top = slices.toSorted((a, b) => b.cents - a.cents)[0];
  const periodButton = (name: typeof period, label: string) => (
    <button
      type="button"
      aria-pressed={period === name}
      onClick={() => setPeriod(name)}
    >
      {label}
    </button>
  );
  return (
    <Card
      title="By category"
      sub={
        period === "week"
          ? `Week ${weekNumberOf(last.isoWeek)}: paid where known, otherwise the estimate`
          : `${nameOf(weeks[0]!)}–${nameOf(last)} · ${money(end)} in all`
      }
      actions={
        <div className={styles.seg} role="group" aria-label="Period">
          {periodButton("week", "This week")}
          {periodButton("all", plural(weeks.length, "week"))}
        </div>
      }
      table={{
        head: ["Category", "Spend", "Share"],
        rows: slices.map(({ name, cents }) => [
          name,
          money(cents),
          percent(cents, whole),
        ]),
      }}
    >
      <div className={`${styles.dnut} ${pointed ? styles.hasHl : ""}`}>
        <div className={styles.dnutSvg}>
          <svg viewBox="0 0 180 180" role="img" aria-label="Spend by category">
            {slices.map(({ key, colour, cents, start }) => (
              <circle
                key={key}
                className={`${styles.dseg} ${colour} ${isPointed(key)}`}
                {...point(key)}
                cx="90"
                cy="90"
                r="70"
                strokeDasharray={`${Math.max(0, (cents / whole) * DONUT - 2.5)} ${DONUT}`}
                strokeDashoffset={(-start / whole) * DONUT}
              />
            ))}
          </svg>
          <div className={styles.dnutMid}>
            <b>{roundMoney(end)}</b>
            <small>
              {period === "week" ? "this week" : plural(weeks.length, "week")}
            </small>
          </div>
        </div>
        <ul className={styles.dleg}>
          {slices.map(({ key, name, colour, cents }) => (
            <li key={key}>
              <button
                type="button"
                className={`${colour} ${isPointed(key)}`}
                {...point(key)}
                onClick={() => onCategory(key)}
              >
                <i />
                <span>{name}</span>
                <b>{money(cents)}</b>
                <em>{percent(cents, whole)}</em>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {top && (
        <Note icon="spark">
          <b>{top.name}</b> is {percent(top.cents, whole)} of the spend. Click a
          category to show it in the list.
        </Note>
      )}
    </Card>
  );
}

function Accuracy({ weeks }: { weeks: SpendWeek[] }) {
  const { money, signedPercent } = useAmounts();
  const compared = weeks
    .filter((week) => week.estimateOfPaid > 0)
    .map((week) => ({ week, gap: gapOf(week) }));
  const average = mean(compared.map(({ gap }) => gap));
  const widest = Math.max(0.06, ...compared.map(({ gap }) => Math.abs(gap)));
  return (
    <Card
      title="Estimate accuracy"
      sub={
        <>
          On average you pay <b>{signedPercent(average)}</b>{" "}
          {average >= 0 ? "over" : "under"} the estimate
        </>
      }
      table={{
        head: ["Week", "Paid", "Estimate of the same items", "Difference"],
        rows: compared.map(({ week, gap }) => [
          `${nameOf(week)}${week.inProgress ? " (so far)" : ""}`,
          money(week.paid),
          money(week.estimateOfPaid),
          signedPercent(gap),
        ]),
      }}
    >
      <div className={styles.acc}>
        {compared.map(({ week, gap }) => (
          <div
            key={week.isoWeek}
            className={`${styles.accR} ${week.inProgress ? styles.isPart : ""}`}
          >
            <span className={styles.accW}>
              {nameOf(week)}
              {week.inProgress && <small>so far</small>}
            </span>
            <span className={styles.accTrack}>
              <span className={styles.accMid} />
              <i
                className={gap >= 0 ? styles.over : styles.under}
                style={{
                  [gap >= 0 ? "left" : "right"]: "50%",
                  width: `${(Math.abs(gap) / widest) * 50}%`,
                }}
              />
            </span>
            <b className={styles.accV}>{signedPercent(gap)}</b>
          </div>
        ))}
        <div className={styles.accAxis}>
          <span>Under the estimate</span>
          <span>Over</span>
        </div>
      </div>
      <Note icon="spark">
        {Math.abs(average) < 0.02
          ? "Your prices are up to date: estimates land within 2%."
          : `Estimates run ${average > 0 ? "low" : "high"}. Updating the prices of your 3 most bought items would tighten them.`}
      </Note>
    </Card>
  );
}

function Biggest({
  items,
  isoWeek,
  onItem,
}: Pick<Props, "items" | "isoWeek" | "onItem">) {
  const { money } = useAmounts();
  const toBuy = items.filter((item) => !item.atHome);
  const biggest = toBuy
    .filter((item) => costOf(item) > 0)
    .toSorted((a, b) => costOf(b) - costOf(a))
    .slice(0, 6)
    .map((item) => ({
      item,
      cents: costOf(item),
      isPaid: item.actualCostCents !== null,
      unused: packsOf(item)?.unused ?? 0,
    }));
  const estimate = toBuy.reduce((sum, i) => sum + (i.estCostCents ?? 0), 0);
  const share = biggest.reduce((sum, { cents }) => sum + cents, 0);
  return (
    <Card
      title="Biggest items this week"
      sub={
        <>
          These {biggest.length} are <b>{percent(share, estimate || 1)}</b> of
          week {weekNumberOf(isoWeek)}’s estimate
        </>
      }
      table={{
        head: ["Item", "Cost", "Basis", "Pack left over"],
        rows: biggest.map(({ item, cents, isPaid, unused }) => [
          item.label,
          money(cents),
          isPaid ? "Paid" : "Estimate",
          unused ? percent(unused, 1) : "—",
        ]),
      }}
    >
      <div className={styles.hbars}>
        {biggest.map(({ item, cents, isPaid, unused }) => (
          <button
            key={item.id}
            type="button"
            className={styles.hb}
            onClick={() => onItem(item)}
          >
            <span className={styles.hbN}>
              {item.ingredientId !== null && (
                <FoodThumb category={item.category} size="xs" />
              )}
              <span>{item.label}</span>
              {unused > 0.6 && <em>{percent(unused, 1)} left over</em>}
            </span>
            <span className={styles.hbT}>
              <i
                className={isPaid ? styles.paid : styles.est}
                style={{ width: percent(cents, biggest[0]!.cents) }}
              />
            </span>
            <b>
              {!isPaid && "~"}
              {money(cents)}
            </b>
          </button>
        ))}
      </div>
      <Note icon="scale">
        Whole packs make small quantities expensive. “Left over” is the share of
        the pack the plan does not use.
      </Note>
    </Card>
  );
}

function FoodCost({ weeks }: { weeks: SpendWeek[] }) {
  const { money } = useAmounts();
  const last = weeks.at(-1)!;
  const cost = costPer1000Kcal(last);
  const average = mean(weeks.slice(0, -1).map(costPer1000Kcal));
  const isKnown = last.kcal > 0 && last.protein > 0;
  return (
    <Card
      title="What your food costs"
      sub="Estimate per 1 000 kcal and per 100 g of protein planned"
      table={{
        head: ["Week", "€ per 1 000 kcal", "€ per 100 g protein"],
        rows: weeks.map((week) => [
          nameOf(week),
          money(costPer1000Kcal(week)),
          money(costPer100gProtein(week)),
        ]),
      }}
    >
      {isKnown ? (
        <div className={styles.lcs}>
          <LineChart
            label="Per 1 000 kcal"
            unit="per 1 000 kcal"
            weeks={weeks}
            values={weeks.map(costPer1000Kcal)}
          />
          <LineChart
            label="Per 100 g protein"
            unit="per 100 g protein"
            weeks={weeks}
            values={weeks.map(costPer100gProtein)}
          />
        </div>
      ) : (
        <p className={styles.icardNote}>No food costs to compare this week.</p>
      )}
      {isKnown && average > 0 && (
        <Note icon="spark">
          Week {weekNumberOf(last.isoWeek)} costs <b>{money(cost)}</b> per 1 000
          kcal, {cost > average ? "above" : "below"} the {money(average)}{" "}
          average.
        </Note>
      )}
    </Card>
  );
}
