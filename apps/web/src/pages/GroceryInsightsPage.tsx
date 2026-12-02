// SPEC-005 US-6 (AC-10): where the grocery money goes. Weekly spend and the category split of the
// last 8 weeks that have a list; each chart has a table view.
import { type Category, formatEUR } from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { Button } from "../design-system/atoms/Button/index.ts";
import { Card } from "../design-system/atoms/Card/index.ts";
import { Donut } from "../design-system/organisms/Donut/index.ts";
import { ChartTable } from "../design-system/organisms/ChartTable/index.ts";
import {
  SpendChart,
  type SpendWeek,
} from "../design-system/organisms/SpendChart/index.ts";
import { useLocale } from "../locale.tsx";
import { navigate } from "../router.ts";
import styles from "./GroceryInsightsPage.module.css";

type Spending = {
  weeks: { isoWeek: string; estimatedCents: number; actualCents: number }[];
  byCategory: { category: Category; cents: number }[];
};
type Detail = {
  weeks: {
    isoWeek: string;
    totalCents: number;
    estimatedCount: number;
    paidCents: number;
    estimateOfPaidCents: number;
    kcal: number;
    protein: number;
  }[];
  biggest: { label: string; cents: number; paid: boolean }[];
};
type View =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: Spending };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function GroceryInsightsPage({ isoWeek }: { isoWeek: string }) {
  const locale = useLocale();
  const [view, setView] = useState<View>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [detail, setDetail] = useState<Detail>();

  useEffect(() => {
    let live = true;
    setView({ status: "loading" });
    fetch("/api/spending?weeks=8")
      .then((r) => (r.ok ? (r.json() as Promise<Spending>) : Promise.reject()))
      .then((data) => live && setView({ status: "ready", data }))
      .catch(() => live && setView({ status: "error" }));
    return () => {
      live = false;
    };
  }, [attempt]);
  useEffect(() => {
    const controller = new AbortController();
    setDetail(undefined);
    fetch(`/api/spending/details/${isoWeek}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const body = (await res.json()) as Detail;
        if (body.biggest && !controller.signal.aborted) setDetail(body);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isoWeek, attempt]);

  const data = view.status === "ready" ? view.data : null;
  // Actual spend where it was entered, otherwise the estimate (hatched).
  const weeks: SpendWeek[] =
    detail?.weeks.map((w) => ({
      label: w.isoWeek.slice(5),
      cents: w.totalCents,
      estimated: w.estimatedCount > 0,
    })) ??
    data?.weeks.map((w) => ({
      label: w.isoWeek.slice(5),
      cents: w.actualCents > 0 ? w.actualCents : w.estimatedCents,
      estimated: w.actualCents === 0,
    })) ??
    [];
  const total = data?.byCategory.reduce((n, c) => n + c.cents, 0) ?? 0;
  const slices =
    data?.byCategory.map((c) => ({
      label: cap(c.category),
      color: `var(--food-category-${c.category})`,
      cents: c.cents,
      percent: Math.round((c.cents / total) * 100),
    })) ?? [];

  return (
    <main>
      <div className={styles.head}>
        <h1>Grocery insights</h1>
        <Button
          variant="ghost"
          onClick={() => navigate(`/groceries/${isoWeek}`)}
        >
          Back to list
        </Button>
      </div>
      {view.status === "loading" && <p role="status">Loading insights…</p>}
      {view.status === "error" && (
        <div role="alert" className={styles.alert}>
          <p>Couldn’t load the insights.</p>
          <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}
      {data && (
        <div className={styles.grid}>
          <Card>
            <h2>Expense overview</h2>
            <p className={styles.sub}>€ per week · last 8 weeks</p>
            <SpendChart weeks={weeks} locale={locale} />
          </Card>
          {detail && (
            <>
              <Card title="Estimate accuracy">
                <ChartTable
                  caption="Actual spending against estimates for the same items"
                  columns={[
                    { label: "Week" },
                    ...["Paid", "Estimate", "Difference"].map((label) => ({
                      label,
                      numeric: true,
                    })),
                  ]}
                  rows={detail.weeks
                    .filter((week) => week.estimateOfPaidCents > 0)
                    .map((week) => [
                      week.isoWeek,
                      formatEUR(week.paidCents, locale),
                      formatEUR(week.estimateOfPaidCents, locale),
                      `${Math.round((week.paidCents / week.estimateOfPaidCents - 1) * 100)}%`,
                    ])}
                  empty="Record prices paid to compare them with the estimates."
                />
              </Card>
              <Card title="Biggest items this week">
                <ChartTable
                  caption="Largest shopping costs"
                  columns={[
                    { label: "Item" },
                    { label: "Cost", numeric: true },
                    { label: "Basis" },
                  ]}
                  rows={detail.biggest.map((item) => [
                    item.label,
                    formatEUR(item.cents, locale),
                    item.paid ? "Paid" : "Estimate",
                  ])}
                />
              </Card>
              <Card title="What your food costs">
                <ChartTable
                  caption="Grocery costs by planned nutritional intake"
                  columns={[
                    { label: "Week" },
                    { label: "Per 1,000 kcal", numeric: true },
                    { label: "Per 100 g protein", numeric: true },
                  ]}
                  rows={detail.weeks.map((week) => [
                    week.isoWeek,
                    week.kcal > 0
                      ? formatEUR(
                          Math.round((1000 * week.totalCents) / week.kcal),
                          locale,
                        )
                      : "—",
                    week.protein > 0
                      ? formatEUR(
                          Math.round((100 * week.totalCents) / week.protein),
                          locale,
                        )
                      : "—",
                  ])}
                />
              </Card>
            </>
          )}
          <Card>
            <h2>Expense breakdown</h2>
            <p className={styles.sub}>
              Last 8 weeks{total > 0 && ` · ${formatEUR(total, locale)}`}
            </p>
            <Donut
              slices={slices}
              locale={locale}
              caption="Spend by category"
            />
          </Card>
        </div>
      )}
    </main>
  );
}
