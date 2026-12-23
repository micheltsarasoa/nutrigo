import {
  GroceryPreview,
  isoWeekOf,
  type ShoppingList,
  SpendWeek,
  weekDays,
} from "@nutrigo/shared";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { OfflineBanner } from "../../design-system/molecules/OfflineBanner/index.ts";
import { GroceryPreview as ReviewChanges } from "../../design-system/organisms/GroceryPreview/index.ts";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import type { SyncQueue } from "../../sync-queue.ts";
import banner from "../shared/Banner.module.css";
import {
  addDays,
  relativeWeek,
  shortDate,
  weekday,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import { MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { SearchButton, TopBar } from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { builtAt } from "./built-at.ts";
import { EmptyWeek } from "./EmptyWeek.tsx";
import styles from "./GroceriesPage.module.css";
import { Hero } from "./Hero.tsx";
import { Insights } from "./Insights.tsx";
import { type Filters, statusOf, totalsOf } from "./list.ts";
import { ListSection } from "./ListSection.tsx";
import { AddForm, CopiedText, PhoneList } from "./OldForms.tsx";
import { useAmounts } from "./use-amounts.ts";
import { useGroceries } from "./use-groceries.ts";

const SpendWeeks = z.array(SpendWeek);
const goToWeek = (isoWeek: string) => navigate(`/groceries/${isoWeek}`);
const onList = (list: ShoppingList | null) =>
  list?.items.filter((item) => !item.removed) ?? [];

type Props = {
  /** "2026-W43" */
  isoWeek: string;
  /** At least 1200 px. */
  wide: boolean;
  queue?: SyncQueue;
};

/** The shopping list of one week. */
export function GroceriesPage({ isoWeek, wide, queue }: Props) {
  const today = new Date().toLocaleDateString("en-CA");
  const thisWeek = isoWeekOf(today);
  const days = weekDays(isoWeek);
  const weekName = `Week ${weekNumberOf(isoWeek)}`;
  const weekAt = (n: number) => isoWeekOf(addDays(days[0]!, 7 * n));

  const groceries = useGroceries(isoWeek, queue);
  const { view, connection, problem } = groceries;
  const list = view.status === "ready" ? view.list : null;
  const [reviewing, setReviewing] = useState(false);
  const plan = useApi(
    view.status === "ready" && (!list || reviewing)
      ? `/api/shopping-lists/${isoWeek}/preview`
      : null,
    GroceryPreview,
  );
  const spending = useApi("/api/spending", SpendWeeks);
  // The columns follow what was just ticked or priced.
  const reloadSpending = useRef(spending.reload);
  reloadSpending.current = spending.reload;
  useEffect(() => {
    if (groceries.saves) reloadSpending.current();
  }, [groceries.saves]);

  const [filters, setFilters] = useState<Filters>({
    query: "",
    category: null,
    hideDone: false,
  });
  const changeFilters = (change: Partial<Filters>) =>
    setFilters((all) => ({ ...all, ...change }));
  const [storeMode, setStoreMode] = useState(false);
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const { quantity } = useAmounts();

  const items = onList(list);
  const totals = totalsOf(items);
  const before = groceries.previous;

  const openReview = () => setReviewing(true);
  async function generate(mode: "create" | "regenerate") {
    if (!(await groceries.generate(mode))) return;
    setReviewing(false);
  }
  async function copyList() {
    const text = items
      .filter((item) => statusOf(item) === "pending")
      .map(
        (item) =>
          `- ${item.label}${item.quantity === null ? "" : ` · ${quantity(item.quantity, item.unit)}`}`,
      )
      .join("\n");
    setCopied(text);
    await navigator.clipboard?.writeText(text).catch(() => {});
  }

  return (
    <main className={ui.page}>
      <TopBar>
        <div className={styles.ptitle}>
          <h1>Groceries</h1>
          <p aria-live="polite">
            {weekName} · {relativeWeek(days[0]!, weekDays(thisWeek)[0]!)}
            {view.status === "ready" &&
              ` · ${list ? plural(items.length, "item") : "no list yet"}`}
          </p>
        </div>
        <div className={styles.wksw} role="group" aria-label="Week">
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Previous week"
            aria-keyshortcuts="["
            onClick={() => goToWeek(weekAt(-1))}
          >
            <Icon name="prev" />
          </button>
          <MenuButton
            className={styles.wkbtn}
            label={`W${weekNumberOf(isoWeek)} ${weekRange(days)}: switch week`}
            title="Switch week"
            items={[-2, -1, 0, 1].map((n) => {
              const week = isoWeekOf(addDays(today, 7 * n));
              return {
                label: `Week ${weekNumberOf(week)} · ${weekRange(weekDays(week)).slice(0, -5)}`,
                icon: week === isoWeek ? "check" : "calendar",
                run: () => goToWeek(week),
              };
            })}
          >
            <b>W{weekNumberOf(isoWeek)}</b>{" "}
            <span>{weekRange(days).slice(0, -5)}</span>
            <Icon name="chevron" />
          </MenuButton>
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Next week"
            aria-keyshortcuts="]"
            onClick={() => goToWeek(weekAt(1))}
          >
            <Icon name="next" />
          </button>
        </div>
        <label className={`${ui.field} ${styles.lsearch}`}>
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search groceries"
            autoComplete="off"
            placeholder="Search: avoine, lait, paper…"
            value={filters.query}
            onChange={(event) => changeFilters({ query: event.target.value })}
          />
          {filters.query ? (
            <button
              type="button"
              className={ui.iconBtn}
              aria-label="Clear search"
              onClick={() => changeFilters({ query: "" })}
            >
              <Icon name="close" />
            </button>
          ) : (
            <kbd className={ui.kbd} aria-hidden="true">
              /
            </kbd>
          )}
        </label>
        <div className={styles.tbActs}>
          <SearchButton label="Commands" icon="spark" />
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            aria-pressed={storeMode}
            aria-keyshortcuts="S"
            disabled={!list}
            onClick={() => setStoreMode(!storeMode)}
          >
            <Icon name="store" />
            <span aria-hidden="true">Store mode</span>
            <span className={ui.srOnly}>Store mode</span>
            <kbd className={ui.kbd} aria-hidden="true">
              S
            </kbd>
          </button>
          {wide && !storeMode && (
            <button
              type="button"
              className={`${ui.btn} ${ui.btnPrimary}`}
              aria-keyshortcuts="A"
              disabled={!list}
              onClick={() => setAdding(true)}
            >
              <Icon name="add" />
              <span aria-hidden="true">Add item</span>
              <span className={ui.srOnly}>Add item</span>
              <kbd className={ui.kbd} aria-hidden="true">
                A
              </kbd>
            </button>
          )}
        </div>
      </TopBar>

      <div className={styles.content}>
        {view.status === "loading" && <p role="status">Loading groceries…</p>}
        {view.status === "error" && (
          <div role="alert">
            <p>Couldn’t load the list. Check the connection.</p>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSoft}`}
              onClick={groceries.reload}
            >
              Try again
            </button>
          </div>
        )}
        {connection !== "idle" &&
          (connection !== "syncing" || groceries.pending > 0) && (
            <OfflineBanner
              state={connection}
              pending={groceries.pending}
              onRetry={() => void groceries.sync()}
            />
          )}
        {problem && <p role="alert">{problem}</p>}
        {list?.isStale && !reviewing && !storeMode && (
          <div className={`${banner.banner} ${styles.bannerStale}`}>
            <Icon name="repeat" />
            <p>
              <b>The plan changed since this list was built</b> on{" "}
              {shortDate(builtAt(list.generatedAt).date)} at{" "}
              {builtAt(list.generatedAt).time}: {changedMeals(list)}. Ticks,
              prices and your own items stay when you update it.
            </p>
            <div className={banner.bannerActs}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnPrimary} ${ui.btnSm}`}
                onClick={openReview}
              >
                <Icon name="repeat" />
                Review changes
                <kbd className={ui.kbd} aria-hidden="true">
                  R
                </kbd>
              </button>
            </div>
          </div>
        )}
        {reviewing && (
          <ReviewChanges
            preview={plan.data ?? undefined}
            error={plan.failed ? "Couldn’t preview these groceries." : null}
            saving={groceries.saving}
            onCancel={() => setReviewing(false)}
            onApply={() => void generate("regenerate")}
          />
        )}
        {copied !== null && (
          <CopiedText text={copied} onClose={() => setCopied(null)} />
        )}
        {adding && (
          <AddForm
            onClose={() => setAdding(false)}
            onAdd={(input) =>
              void groceries.add(input).then((ok) => ok && setAdding(false))
            }
          />
        )}

        {view.status === "ready" && !list && (plan.data || plan.failed) && (
          <EmptyWeek
            isoWeek={isoWeek}
            preview={plan.data}
            saving={groceries.saving}
            onGenerate={() => void generate("create")}
            onPlan={() => navigate(`/plan/${isoWeek}`)}
          />
        )}
        {list && !storeMode && (
          <Hero
            list={list}
            items={items}
            totals={totals}
            before={before && totalsOf(onList(before))}
            thisWeek={thisWeek}
            category={filters.category}
            onCategory={(category) => changeFilters({ category })}
          />
        )}
        {list && wide && !storeMode && (
          <ListSection
            list={list}
            items={items}
            totals={totals}
            filters={filters}
            onFilters={changeFilters}
            onChange={(some, patch) => void groceries.change(some, patch)}
          >
            <div className={banner.bannerActs}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                onClick={() => void copyList()}
              >
                <Icon name="copy" />
                Copy list
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm} ${list.isStale ? styles.isDue : ""}`}
                aria-keyshortcuts="R"
                onClick={openReview}
              >
                <Icon name="repeat" />
                Regenerate
                <kbd className={ui.kbd} aria-hidden="true">
                  R
                </kbd>
              </button>
            </div>
          </ListSection>
        )}
        {list && (!wide || storeMode) && (
          <PhoneList
            items={storeMode ? items.filter((item) => !item.atHome) : items}
            weekLabel={weekName.toLowerCase()}
            query={filters.query}
            onChange={(some, patch) => void groceries.change(some, patch)}
            onAdd={() => setAdding(true)}
          />
        )}
        {list && !storeMode && !!spending.data?.length && (
          <Insights
            weeks={spending.data}
            items={items}
            isoWeek={isoWeek}
            onCategory={(category) => {
              changeFilters({ category });
              document.getElementById("list-title")?.scrollIntoView();
            }}
          />
        )}
      </div>
    </main>
  );
}

/** "Sat lunch, Sat dinner" */
const changedMeals = ({ changedMeals }: ShoppingList) =>
  changedMeals.map(({ date, slot }) => `${weekday(date)} ${slot}`).join(", ") ||
  "quantities";

/** /groceries has no week yet: go to this one, and replace it so Back works. */
export function CurrentGroceries() {
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA");
    navigate(`/groceries/${isoWeekOf(today)}`, true);
  }, []);
  return null;
}
