// SPEC-005 US-1 to US-5: the week's shopping list. The page fetches and mutates; the table, the
// phone list and the KPI cards stay props-only. Changes are persisted locally before syncing.
import {
  Category,
  type ShoppingItem,
  type ShoppingList,
  type ItemPatchBatch,
  formatEUR,
  isoWeekOf,
  weekDays,
  weekLabel,
} from "@nutrigo/shared";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { PageHeader } from "../design-system/molecules/PageHeader/index.ts";
import { FeaturePanel } from "../design-system/organisms/FeaturePanel/index.ts";
import { ProgressBar } from "../design-system/atoms/ProgressBar/index.ts";
import { Logo } from "../design-system/atoms/Logo/index.ts";
import { SearchField } from "../design-system/atoms/SearchField/index.ts";
import { Button } from "../design-system/atoms/Button/index.ts";
import { Field } from "../design-system/atoms/Field/index.ts";
import { MoneyField } from "../design-system/atoms/MoneyField/index.ts";
import { Select } from "../design-system/atoms/Select/index.ts";
import { OfflineBanner } from "../design-system/molecules/OfflineBanner/index.ts";
import { WeekNav } from "../design-system/molecules/WeekNav/index.ts";
import { Checkbox } from "../design-system/atoms/Checkbox/index.ts";
import { GroceryPreview } from "../design-system/organisms/GroceryPreview/index.ts";
import { GroceryList } from "../design-system/organisms/GroceryList/index.ts";
import {
  GroceryTable,
  type GroceryTableItem,
} from "../design-system/organisms/GroceryTable/index.ts";
import { useLocale } from "../locale.tsx";
import { navigate } from "../router.ts";
import {
  type SyncQueue,
  createSyncQueue,
  idbStore,
  memoryStore,
  withPendingItems,
} from "../sync-queue.ts";
import styles from "./GroceriesPage.module.css";
import { useGroceryPreview } from "./use-grocery-preview.ts";

const DAY = 24 * 60 * 60 * 1000;
const SAVE_ERROR =
  "Couldn’t save the change. Check the connection and try again.";
const UNITS = [
  { value: "", text: "No unit" },
  { value: "g", text: "g" },
  { value: "ml", text: "ml" },
  { value: "piece", text: "piece" },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const shift = (isoWeek: string, n: number) =>
  isoWeekOf(
    new Date(Date.parse(`${weekDays(isoWeek)[0]}T00:00:00Z`) + n * 7 * DAY)
      .toISOString()
      .slice(0, 10),
  );
const url = (isoWeek: string) => `/api/shopping-lists/${isoWeek}`;
const send = (method: string, to: string, body?: unknown) =>
  fetch(to, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const defaultQueue = createSyncQueue(
  typeof indexedDB === "undefined" ? memoryStore() : idbStore(),
  send,
);

const toRow = (i: ShoppingItem): GroceryTableItem => ({
  id: String(i.id),
  name: i.label,
  category: cap(i.category),
  quantity: i.quantity,
  unit: i.unit,
  // The list API carries no calories yet.
  kcal: null,
  estCents: i.atHome ? null : i.estCostCents,
  actualCents: i.actualCostCents,
  purchased: i.purchasedAt !== null,
  manual: i.ingredientId === null,
  noLongerInPlan: i.noLongerInPlan === true,
  pendingSync: false,
  atHome: i.atHome,
});

const sign = (n: number) => (n > 0 ? "+" : "−");
const plural = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

type View =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: ShoppingItem[] | null; hasMeals: boolean };

export function GroceriesPage({
  isoWeek,
  wide,
  queue = defaultQueue,
}: {
  isoWeek?: string;
  wide: boolean;
  queue?: SyncQueue;
}) {
  const locale = useLocale();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRevision, setPreviewRevision] = useState(0);
  const [shoppingQuery, setShoppingQuery] = useState("");
  const [storeMode, setStoreMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [copyText, setCopyText] = useState<string>();
  const lastChangeAt = useRef(0);
  const timestamp = () => {
    lastChangeAt.current = Math.max(Date.now(), lastChangeAt.current + 1);
    return new Date(lastChangeAt.current).toISOString();
  };
  const today = new Date().toLocaleDateString("en-CA");
  const [view, setView] = useState<View>({ status: "loading" });
  const [previous, setPrevious] = useState<ShoppingList | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({
    label: "",
    category: "others",
    quantity: "",
    unit: "",
  });
  const [opened, setOpened] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [net, setNet] = useState<"idle" | "offline" | "syncing" | "error">(
    navigator.onLine ? "idle" : "offline",
  );
  // After a failed send, the server may have newer values: reload the list once it goes through.
  const stale = useRef(false);

  // /groceries has no week yet: replace it, so Back doesn't land on the redirect.
  useEffect(() => {
    if (!isoWeek) navigate(`/groceries/${isoWeekOf(today)}`, true);
  }, [isoWeek, today]);

  useEffect(() => {
    if (!isoWeek) return;
    const controller = new AbortController();
    const { signal } = controller;
    setView({ status: "loading" });
    (async () => {
      try {
        const [current, last] = await Promise.all([
          fetch(url(isoWeek), { signal }),
          fetch(url(shift(isoWeek, -1)), { signal }).catch(() => null),
        ]);
        if (signal.aborted) return;
        setPrevious(last?.ok ? ((await last.json()) as ShoppingList) : null);
        if (current.ok) {
          const list = (await current.json()) as ShoppingList;
          const waiting = await queue.forWeek(isoWeek);
          if (!signal.aborted)
            setView({
              status: "ready",
              items: withPendingItems(list.items, waiting),
              hasMeals: true,
            });
          return;
        }
        if (current.status !== 404) throw new Error();
        // No list yet: it is "no plan" when the week has no meals to build one from.
        const plan = await fetch(`/api/plans/${isoWeek}`, { signal });
        if (!plan.ok) throw new Error();
        const { days } = (await plan.json()) as {
          days: { slots: Record<string, unknown[]> }[];
        };
        const hasMeals = days.some((d) =>
          Object.values(d.slots).some((s) => s.length > 0),
        );
        setView({ status: "ready", items: null, hasMeals });
      } catch {
        if (!signal.aborted) setView({ status: "error" });
      }
    })();
    return () => controller.abort();
  }, [isoWeek, attempt]);

  // Sends what is queued. Quiet when there is nothing to send.
  async function sync() {
    const waiting = await queue.pending();
    setPending(waiting);
    if (waiting === 0) return setNet(navigator.onLine ? "idle" : "offline");
    if (!navigator.onLine) {
      stale.current = true;
      return setNet("offline");
    }
    setNet("syncing");
    const done = await queue.flush();
    setPending(await queue.pending());
    if (!done.ok) {
      stale.current = true;
      return setNet(navigator.onLine ? "error" : "offline");
    }
    setNet("idle");
    if (isoWeek && (stale.current || done.added > 0)) {
      stale.current = false;
      const res = await fetch(url(isoWeek)).catch(() => null);
      if (res?.ok)
        setItems(
          withPendingItems(
            ((await res.json()) as ShoppingList).items,
            await queue.forWeek(isoWeek),
          ),
        );
    }
  }
  const syncNow = useRef(sync);
  syncNow.current = sync;

  // Changes left from an earlier visit go out when the page opens and whenever the network returns.
  useEffect(() => {
    const go = () => void syncNow.current();
    // Changes left by an earlier visit were not in the list just loaded: reload it once they are sent.
    void queue.pending().then((n) => {
      if (n > 0) stale.current = true;
      go();
    });
    addEventListener("online", go);
    addEventListener("offline", go);
    return () => {
      removeEventListener("online", go);
      removeEventListener("offline", go);
    };
  }, []);

  const items = view.status === "ready" ? view.items : null;
  const groceryPreview = useGroceryPreview(
    isoWeek,
    previewOpen || (items !== null && net === "idle"),
    undefined,
    previewRevision,
  );
  const listPreview = groceryPreview.preview;
  const needsReview =
    listPreview &&
    listPreview.mode === "regenerate" &&
    listPreview.added + listPreview.removed + (listPreview.changed ?? 0) > 0;
  const rows = (items ?? []).map(toRow);
  const setItems = (next: ShoppingItem[]) =>
    setView((v) => (v.status === "ready" ? { ...v, items: next } : v));
  const openPreview = () => {
    setPreviewRevision((revision) => revision + 1);
    setPreviewOpen(true);
  };

  async function generate(mode: "create" | "regenerate") {
    setSaving(true);
    setProblem(null);
    try {
      const res = await send("POST", `${url(isoWeek!)}/generate`, { mode });
      if (!res.ok) throw new Error();
      setItems(((await res.json()) as ShoppingList).items);
      setView((v) => (v.status === "ready" ? { ...v, hasMeals: true } : v));
      setPreviewOpen(false);
      setPreviewRevision((revision) => revision + 1);
    } catch {
      setProblem(SAVE_ERROR);
    } finally {
      setSaving(false);
    }
  }

  // Shows the change now, then sends it; on failure the server's list comes back.
  async function changeItems(
    ids: string[],
    patch: ItemPatchBatch[number]["patch"],
  ) {
    const ops = ids.map((id) => ({
      kind: "patch" as const,
      isoWeek: isoWeek!,
      id: Number(id),
      patch,
      updatedAt: timestamp(),
    }));
    try {
      for (const op of ops) await queue.enqueue(op);
      setProblem(null);
      setView((v) =>
        v.status === "ready" && v.items
          ? { ...v, items: withPendingItems(v.items, ops) }
          : v,
      );
      await sync();
    } catch {
      setProblem(SAVE_ERROR);
    }
  }
  const change = (id: string, patch: ItemPatchBatch[number]["patch"]) =>
    changeItems([id], patch);

  async function addItem() {
    const quantity = Number(draft.quantity);
    const input = {
      label: draft.label,
      category: draft.category as Category,
      quantity: draft.quantity && quantity > 0 ? quantity : null,
      unit: (draft.unit || null) as ShoppingItem["unit"],
      clientId: crypto.randomUUID(),
    };
    const op = {
      kind: "add" as const,
      isoWeek: isoWeek!,
      tempId: -(crypto.getRandomValues(new Uint32Array(1))[0]! + 1),
      input,
      updatedAt: timestamp(),
    };
    try {
      await queue.enqueue(op);
      setProblem(null);
      setView((v) =>
        v.status === "ready" && v.items
          ? { ...v, items: withPendingItems(v.items, [op]) }
          : v,
      );
      setAdding(false);
      setDraft({ label: "", category: "others", quantity: "", unit: "" });
      await sync();
    } catch {
      setProblem(SAVE_ERROR);
    }
  }

  const state =
    items !== null
      ? "ready"
      : view.status === "ready" && view.hasMeals
        ? "noList"
        : "noPlan";
  const estimated = (items ?? []).reduce(
    (n, i) => n + (i.atHome ? 0 : (i.estCostCents ?? 0)),
    0,
  );
  const excluded = (items ?? []).filter(
    (i) => !i.atHome && i.estCostCents === null,
  ).length;
  const delta = (
    now: number,
    before: number | undefined,
    text: (n: number) => string,
  ) =>
    before === undefined || now === before
      ? undefined
      : {
          direction: now > before ? ("up" as const) : ("down" as const),
          text: `${sign(now - before)}${text(Math.abs(now - before))} vs last week`,
        };
  const kpis = [
    {
      label: "Estimated cost",
      value: `~${formatEUR(estimated, locale)}`,
      delta: delta(estimated, previous?.estimatedCents, (n) =>
        formatEUR(n, locale),
      ),
      hint: excluded > 0 ? `Estimate excludes ${plural(excluded)}` : undefined,
    },
    {
      label: "Total items",
      value: String(rows.length),
      delta: delta(rows.length, previous?.items.length, String),
      hint: previous ? undefined : "No previous list",
    },
  ];
  const week = isoWeek ?? isoWeekOf(today);
  const openedRow = rows.find((r) => r.id === opened);
  const showTable = wide && !storeMode;
  const storeRows = storeMode ? rows.filter((row) => !row.atHome) : rows;
  const picked = rows.filter((row) => selected.includes(row.id));
  const toBuy = rows.filter((row) => !row.atHome);
  const bought = toBuy.filter((row) => row.purchased);
  const paid = bought.reduce((sum, item) => sum + (item.actualCents ?? 0), 0);
  const compared = bought.filter(
    (row) =>
      row.actualCents !== null && row.estCents !== null && row.estCents > 0,
  );
  const comparedPaid = compared.reduce(
    (sum, item) => sum + (item.actualCents ?? 0),
    0,
  );
  const comparedEstimate = compared.reduce(
    (sum, item) => sum + (item.estCents ?? 0),
    0,
  );
  const remaining = toBuy
    .filter((row) => !row.purchased)
    .reduce((sum, item) => sum + (item.estCents ?? 0), 0);
  const aisles = Category.options.flatMap((category) => {
    const cents = (items ?? [])
      .filter((item) => item.category === category && !item.atHome)
      .reduce((sum, item) => sum + (item.estCostCents ?? 0), 0);
    return cents > 0 ? [{ category, cents }] : [];
  });
  async function copyList() {
    const text = rows
      .filter((row) => !row.purchased && !row.atHome)
      .map(
        (row) =>
          `- ${row.name}${row.quantity === null ? "" : ` · ${row.quantity} ${row.unit ?? ""}`}`,
      )
      .join("\n");
    setCopyText(text);
    await navigator.clipboard?.writeText(text).catch(() => {});
  }

  return (
    <main>
      <PageHeader
        title="Groceries"
        subtitle={`Week ${Number(week.slice(-2))}${state === "ready" ? ` · ${plural(rows.length)}` : ""}`}
      >
        {isoWeek && (
          <WeekNav
            label={weekLabel(isoWeek)}
            isCurrentWeek={isoWeek === isoWeekOf(today)}
            loading={view.status === "loading"}
            onPrevious={() => navigate(`/groceries/${shift(isoWeek, -1)}`)}
            onNext={() => navigate(`/groceries/${shift(isoWeek, 1)}`)}
            onToday={() => navigate(`/groceries/${isoWeekOf(today)}`)}
          />
        )}
        {showTable && state === "ready" && (
          <Button
            icon="add"
            aria-keyshortcuts="A"
            onClick={() => setAdding(true)}
          >
            Add item
          </Button>
        )}
        {state === "ready" && (
          <>
            <Button
              variant="ghost"
              aria-pressed={storeMode}
              aria-keyshortcuts="S"
              onClick={() => setStoreMode((value) => !value)}
            >
              {storeMode ? "Exit store mode" : "Store mode"}
            </Button>
            {!showTable && (
              <SearchField
                label="Search groceries"
                size="sm"
                value={shoppingQuery}
                onChange={(event) => setShoppingQuery(event.target.value)}
              />
            )}
            {showTable ? (
              <>
                <Button variant="ghost" onClick={() => void copyList()}>
                  Copy list
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => navigate(`/groceries/${week}/insights`)}
                >
                  Spending insights
                </Button>
              </>
            ) : (
              !storeMode && (
                <details className={styles.shoppingActions}>
                  <summary>List actions</summary>
                  <div>
                    <Button variant="ghost" onClick={() => void copyList()}>
                      Copy list
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => navigate(`/groceries/${week}/insights`)}
                    >
                      Spending insights
                    </Button>
                    <Button variant="ghost" onClick={openPreview}>
                      Regenerate
                    </Button>
                  </div>
                </details>
              )
            )}
          </>
        )}
      </PageHeader>
      {needsReview && net === "idle" && !previewOpen && !storeMode && (
        <div className={styles.alert}>
          <p>Planned groceries differ from this list.</p>
          <Button onClick={openPreview}>Review changes</Button>
        </div>
      )}
      {previewOpen && (
        <GroceryPreview
          {...groceryPreview}
          saving={saving}
          onCancel={() => setPreviewOpen(false)}
          onApply={() => void generate("regenerate")}
        />
      )}
      {copyText !== undefined && (
        <div className={styles.form}>
          <Field
            label="List as text"
            multiline
            value={copyText}
            readOnly
            rows={5}
          />
          <Button variant="ghost" onClick={() => setCopyText(undefined)}>
            Done
          </Button>
        </div>
      )}
      {net !== "idle" && (net !== "syncing" || pending > 0) && (
        <OfflineBanner
          state={net}
          pending={pending}
          onRetry={() => void sync()}
        />
      )}
      {problem && (
        <p role="alert" className={styles.alert}>
          {problem}
        </p>
      )}
      {view.status === "loading" && <p role="status">Loading groceries…</p>}
      {view.status === "error" && (
        <div role="alert" className={styles.alert}>
          <p>Couldn’t load the list.</p>
          <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}
      {adding && (
        <form
          className={styles.form}
          aria-label="Add item"
          onSubmit={(e) => {
            e.preventDefault();
            void addItem();
          }}
        >
          <Field
            label="Name"
            value={draft.label}
            onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            required
          />
          <Select
            label="Category"
            options={Category.options.map((c) => ({ value: c, text: cap(c) }))}
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value })}
          />
          <Field
            label="Quantity (optional)"
            type="number"
            value={draft.quantity}
            onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
          />
          <Select
            label="Unit"
            options={UNITS}
            value={draft.unit}
            onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
          />
          <Button type="submit" loading={saving}>
            Save item
          </Button>
          <Button variant="ghost" onClick={() => setAdding(false)}>
            Cancel
          </Button>
        </form>
      )}
      {state === "ready" && !storeMode && (
        <FeaturePanel
          label={`Week ${Number(week.slice(-2))} · ${weekLabel(week)}`}
          title={`${bought.length} of ${toBuy.length} in the basket. About ${formatEUR(remaining, locale)} left to buy.`}
          compactMedia
          media={
            showTable && (
              <div className={styles.receipt} aria-hidden="true">
                <div className={styles.receiptBrand}>
                  <Logo size="sm" orbit />
                  <b>NUTRIGO</b>
                </div>
                <p>WEEK {Number(week.slice(-2))} · ESTIMATE</p>
                <dl>
                  {aisles.map(({ category, cents }) => (
                    <div key={category}>
                      <dt>{cap(category)}</dt>
                      <dd>{formatEUR(cents, locale)}</dd>
                    </div>
                  ))}
                </dl>
                <dl>
                  <div>
                    <dt>ESTIMATE</dt>
                    <dd>{formatEUR(estimated, locale)}</dd>
                  </div>
                  <div>
                    <dt>PAID SO FAR</dt>
                    <dd>{formatEUR(paid, locale)}</dd>
                  </div>
                  <div>
                    <dt>STILL TO BUY</dt>
                    <dd>{formatEUR(remaining, locale)}</dd>
                  </div>
                </dl>
                <div className={styles.barcode} />
              </div>
            )
          }
          metrics={[
            ...kpis.map(({ label, value, delta, hint }) => ({
              label,
              value,
              detail: (delta || hint) && (
                <>
                  {delta && (
                    <span className={styles.metricDetail}>{delta.text}</span>
                  )}
                  {hint && <span className={styles.metricDetail}>{hint}</span>}
                </>
              ),
            })),
            { label: "Paid so far", value: formatEUR(paid, locale) },
            ...(!storeMode && comparedEstimate > 0
              ? [
                  {
                    label: "Paid vs estimate",
                    value: `${Math.round((comparedPaid / comparedEstimate) * 100)}%`,
                    detail: `${plural(compared.length)} with both prices`,
                  },
                ]
              : []),
            { label: "At home", value: rows.length - toBuy.length },
          ]}
        >
          {!showTable && toBuy.length > 0 && (
            <div
              aria-hidden="true"
              className={styles.basketRing}
              style={
                {
                  "--basket-fill": `${(bought.length / toBuy.length) * 100}%`,
                } as CSSProperties
              }
            >
              <span>
                <b>{bought.length}</b>
                <small> of {toBuy.length}</small>
              </span>
            </div>
          )}
          <ProgressBar
            label="Shopping progress"
            value={bought.length}
            max={Math.max(1, toBuy.length)}
          />
          {aisles.length > 0 && (
            <div className={styles.aisles}>
              <div aria-hidden="true" className={styles.aisleBar}>
                {aisles.map(({ category, cents }) => (
                  <i
                    key={category}
                    style={{
                      width: `${(cents / estimated) * 100}%`,
                      background: `var(--food-category-${category})`,
                    }}
                  />
                ))}
              </div>
              <ul>
                {aisles.map(({ category, cents }) => (
                  <li key={category}>
                    <i
                      style={{ background: `var(--food-category-${category})` }}
                    />
                    {cap(category)} {formatEUR(cents, locale)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </FeaturePanel>
      )}
      {state === "ready" && <h2 className={styles.listTitle}>Shopping list</h2>}
      {state === "ready" && !storeMode && (
        <details>
          <summary>Select items</summary>
          <div className={styles.form}>
            <Button
              variant="ghost"
              disabled={!picked.length}
              onClick={() =>
                void changeItems(
                  picked.map((row) => row.id),
                  { purchased: true },
                )
              }
            >
              Mark purchased
            </Button>
            <Button
              variant="ghost"
              disabled={!picked.length}
              onClick={() =>
                void changeItems(
                  picked.map((row) => row.id),
                  { purchased: false, atHome: false },
                )
              }
            >
              Mark pending
            </Button>
            <Button
              variant="ghost"
              disabled={!picked.some((row) => !row.manual)}
              onClick={() =>
                void changeItems(
                  picked.filter((row) => !row.manual).map((row) => row.id),
                  { atHome: true },
                )
              }
            >
              At home
            </Button>
            <Button variant="ghost" onClick={() => setSelected([])}>
              Clear
            </Button>
            {rows.map((row) => (
              <Checkbox
                key={row.id}
                label={`Select ${row.name}`}
                checked={selected.includes(row.id)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((ids) =>
                    checked
                      ? [...ids, row.id]
                      : ids.filter((id) => id !== row.id),
                  );
                }}
              />
            ))}
          </div>
        </details>
      )}
      {view.status === "ready" &&
        (showTable ? (
          <GroceryTable
            state={state}
            weekLabel={`week ${Number(week.slice(-2))}`}
            items={rows}
            kpis={[]}
            locale={locale}
            onToggle={(id, purchased) => void change(id, { purchased })}
            onQuantity={(id, quantity) => void change(id, { quantity })}
            onActual={(id, cents) =>
              void change(id, { actualCostCents: cents })
            }
            onRegenerate={openPreview}
            onGenerate={() => void generate("create")}
            onGoToPlan={() => navigate(`/plan/${week}`)}
            onInsights={() => navigate(`/groceries/${week}/insights`)}
          />
        ) : (
          <GroceryList
            state={state}
            weekLabel={`week ${Number(week.slice(-2))}`}
            items={storeRows}
            query={shoppingQuery}
            locale={locale}
            onToggle={(id, purchased) => void change(id, { purchased })}
            onOpen={setOpened}
            onAdd={() => setAdding(true)}
            onGenerate={() => void generate("create")}
            onGoToPlan={() => navigate(`/plan/${week}`)}
            onInsights={() => navigate(`/groceries/${week}/insights`)}
          />
        ))}
      {!showTable && openedRow && (
        <div
          role="group"
          aria-label={`Details of ${openedRow.name}`}
          className={styles.form}
        >
          <MoneyField
            label={`Actual price of ${openedRow.name}`}
            value={openedRow.actualCents}
            locale={locale}
            onChange={(cents) =>
              void change(openedRow.id, { actualCostCents: cents })
            }
          />
          {!openedRow.manual && (
            <Button
              variant="ghost"
              onClick={() => {
                void change(openedRow.id, { atHome: !openedRow.atHome });
                setOpened(null);
              }}
            >
              {openedRow.atHome ? "Put back on list" : "Already at home"}
            </Button>
          )}
          <Button variant="ghost" onClick={() => setOpened(null)}>
            Done
          </Button>
        </div>
      )}
    </main>
  );
}
