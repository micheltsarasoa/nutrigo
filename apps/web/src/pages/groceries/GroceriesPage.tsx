import {
  type Category,
  GroceryPreview,
  Ingredient,
  isoWeekOf,
  ListProgress,
  type ShoppingItem,
  type ShoppingList,
  SpendWeek,
  weekDays,
} from "@nutrigo/shared";
import { useContext, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { OfflineBanner } from "../../design-system/molecules/OfflineBanner/index.ts";
import { navigate } from "../../router.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import type { SyncQueue } from "../../sync-queue.ts";
import { CopyDialog } from "../shared/CopyDialog.tsx";
import banner from "../shared/Banner.module.css";
import {
  addDays,
  shortDate,
  weekday,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import type { Action } from "../shared/food-commands.tsx";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { Toasts } from "../shared/Toasts.tsx";
import { useApi } from "../shared/use-api.ts";
import type { Advice } from "./advice.ts";
import { builtAt } from "./built-at.ts";
import { groceryCommands } from "./commands.tsx";
import { copyPlan, removeMeals } from "./copy-plan.ts";
import { diffOf } from "./diff.ts";
import { EmptyWeek } from "./EmptyWeek.tsx";
import styles from "./GroceriesPage.module.css";
import { GroceriesBar } from "./GroceriesBar.tsx";
import { focusRow } from "./GroceryTable.tsx";
import { Hero } from "./Hero.tsx";
import { Insights } from "./Insights.tsx";
import { InFullDialog } from "./InFullDialog.tsx";
import { ItemDialog } from "./ItemDialog.tsx";
import { listText, type TextKind } from "./list-text.ts";
import {
  type Filters,
  filterItems,
  keyOf,
  type Sort,
  SORTS,
  totalsOf,
} from "./list.ts";
import { ListSection } from "./ListSection.tsx";
import { guessCategory } from "./match.ts";
import { PhoneList } from "./PhoneList.tsx";
import { PriceDialog } from "./PriceDialog.tsx";
import { PutAwayDialog } from "./PutAwayDialog.tsx";
import { RegenerateDialog } from "./RegenerateDialog.tsx";
import { StockNote } from "./StockNote.tsx";
import { StoreMode } from "./StoreMode.tsx";
import { useStored } from "../shared/use-stored.ts";
import { useAmounts } from "./use-amounts.ts";
import { useGroceries } from "./use-groceries.ts";
import { useGroceryActions } from "./use-grocery-actions.ts";
import { useStock } from "./use-stock.ts";

const SpendWeeks = z.array(SpendWeek);
const AllProgress = z.array(ListProgress);
const Ingredients = z.array(Ingredient);
/** A new item has no number yet. */
const asItem = (item: GroceryPreview["items"][number]): ShoppingItem => ({
  ...item,
  id: item.id ?? 0,
});
const goToWeek = (isoWeek: string) => navigate(`/groceries/${isoWeek}`);
const onList = (list: ShoppingList | null) =>
  list?.items.filter((item) => !item.removed) ?? [];

type OpenDialog =
  /** Without an item, it adds one. */
  | { kind: "item"; item?: ShoppingItem; name?: string }
  | { kind: "price"; item: ShoppingItem }
  | { kind: "regenerate" }
  | { kind: "copy"; text: string }
  | { kind: "inFull" }
  | { kind: "putAway" };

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

  const groceries = useGroceries(isoWeek, queue);
  const { view, connection, problem } = groceries;
  const list = view.status === "ready" ? view.list : null;
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const plan = useApi(
    view.status === "ready" && (!list || dialog?.kind === "regenerate")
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

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [hides, setHides] = useStored("nutrigo-groceries-hide", "false");
  const hideDone = hides === "true";
  const filters = { query, category, hideDone };
  function changeFilters(change: Partial<Filters>) {
    if (change.query !== undefined) setQuery(change.query);
    if (change.category !== undefined) setCategory(change.category);
    if (change.hideDone !== undefined) setHides(String(change.hideDone));
  }
  const [sort, setSort] = useState<Sort>("aisle");
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [storeMode, setStoreMode] = useState(false);
  const closeDialog = () => setDialog(null);
  /** The rows to point at, and the ones the last update added. */
  const [newKeys, setNewKeys] = useState<ReadonlySet<string>>(new Set());
  const [addedKeys, setAddedKeys] = useState<ReadonlySet<string>>(new Set());
  const search = useRef<HTMLInputElement>(null);
  const text = useAmounts();

  const items = onList(list);
  const totals = totalsOf(items);
  const before = groceries.previous;
  const foods = useApi("/api/ingredients", Ingredients).data ?? [];

  function pointAt(key: string) {
    setNewKeys(new Set([key]));
    focusRow(key);
  }
  const actions = useGroceryActions(groceries, items, pointAt);
  const { say } = actions;
  const isPast = isoWeek < thisWeek;
  const fridge = useStock(isoWeek, isPast, list, groceries, say);
  const { home } = fridge;
  const subtracts = list?.stock?.subtracts ?? false;
  // The foods of an older list, or without the network, are the ones marked at home.
  const atHome = home && subtracts ? home.covered : totals.atHome;
  const bought = items.filter((item) => !item.atHome && item.purchasedAt);
  function openPutAway() {
    fridge.clearFailure();
    setDialog({ kind: "putAway" });
  }

  /** Shows an item in the list, even when a filter hides it. */
  function show(item: ShoppingItem) {
    if (!filterItems([item], filters).length)
      changeFilters({ query: "", category: null, hideDone: false });
    closeDialog();
    pointAt(keyOf(item));
  }
  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView();
  function showCategory(next: Category | null) {
    setCategory(next);
    scrollTo("list-title");
  }

  async function generate(mode: "create" | "regenerate") {
    const next = await groceries.generate(mode);
    if (!next) return;
    closeDialog();
    if (mode === "create") {
      const { count, estimate } = totalsOf(onList(next));
      const stock = next.stock?.subtracts ? " · your stock is subtracted" : "";
      return say(
        `List generated · **${plural(count, "item")}**, ~${text.money(estimate)}${stock}`,
        "spark",
      );
    }
    const { added, changed, kept } = diffOf(items, onList(next));
    const fresh = added.map(keyOf);
    setAddedKeys(new Set(fresh));
    setNewKeys(
      new Set([...fresh, ...changed.map(({ item }) => String(item.id))]),
    );
    say(
      `List updated · **${added.length} added, ${changed.length} changed**, ${kept.length} kept as no longer in plan`,
      "repeat",
    );
  }

  async function copyWeek() {
    try {
      const ids = await copyPlan(thisWeek, isoWeek);
      plan.reload();
      say(
        `Copied ${plural(ids.length, "planned meal")} into ${weekName.toLowerCase()}`,
        "copy",
        () => void removeMeals(ids).then(plan.reload, () => {}),
      );
    } catch {
      say("Couldn’t copy the plan. Check the connection.", "alert");
    }
  }

  async function copyList(kind: TextKind, what: string) {
    const copied = listText(
      items,
      kind,
      `${weekName} (${weekRange(days)})`,
      text,
    );
    try {
      await navigator.clipboard.writeText(copied);
      say(`Copied ${what}`, "copy");
    } catch {
      setDialog({ kind: "copy", text: copied });
    }
  }
  const copies: MenuItem[] = [
    {
      label: "What’s left to buy",
      icon: "groceries",
      hint: "with estimates",
      run: () => void copyList("left", "what’s left"),
    },
    {
      label: "The whole list",
      icon: "receipt",
      hint: "with prices",
      run: () => void copyList("all", "the whole list"),
    },
    {
      label: "Names and quantities only",
      icon: "list",
      run: () => void copyList("names", "the list"),
    },
  ];

  function onAdvice(advice: Advice["action"]) {
    if (advice.kind === "insights") return scrollTo("insights-title");
    if (advice.kind === "plan") return navigate(`/plan/${isoWeek}`);
    const { kind, item } = advice;
    if (kind === "trim") void actions.trim(item, advice.quantity);
    else if (kind === "price") setDialog({ kind: "price", item });
    else show(item);
  }

  const openAdd = (name = "") => setDialog({ kind: "item", name });
  const quickAdd = (label: string) =>
    void actions.add({
      label,
      category: guessCategory(label, foods),
      quantity: 1,
      unit: "piece",
    });

  const progress = useApi("/api/shopping-lists", AllProgress).data ?? [];
  const weeks: MenuItem[] = [-2, -1, 0, 1].map((n) => {
    const week = isoWeekOf(addDays(today, 7 * n));
    const known = progress.find((one) => one.isoWeek === week);
    // This week's figures are the ones on the page: they are the newest.
    const { toBuy, bought } = week === isoWeek && list ? totals : (known ?? {});
    return {
      label: `Week ${weekNumberOf(week)} · ${weekRange(weekDays(week)).slice(0, -5)}`,
      icon: week === isoWeek ? "check" : "calendar",
      hint:
        toBuy === undefined
          ? "no list yet"
          : bought === toBuy
            ? "all purchased"
            : `${bought} of ${toBuy}`,
      run: () => goToWeek(week),
    };
  });

  const listActions: Action[] = list
    ? [
        {
          label: "Add an item",
          detail: "Kitchen paper, coffee… with an optional price",
          icon: "add",
          shortcut: "A",
          run: () => openAdd(),
        },
        {
          label: "Regenerate from the plan",
          detail: list.isStale
            ? "The plan changed: review the differences"
            : "The list matches the plan",
          icon: "repeat",
          shortcut: "R",
          run: () => setDialog({ kind: "regenerate" }),
        },
        {
          label: "Store mode",
          detail: "A big checklist by aisle, for the shop",
          icon: "store",
          shortcut: "S",
          run: () =>
            totals.toBuy
              ? setStoreMode(true)
              : say("Nothing left to buy", "store"),
        },
        {
          label: "Copy what’s left to buy",
          detail: "As text, grouped by aisle",
          icon: "copy",
          run: () => void copyList("left", "what’s left"),
        },
        {
          label: hideDone ? "Show purchased items" : "Hide purchased items",
          detail: "In the list",
          icon: "check",
          shortcut: "H",
          run: () => setHides(String(!hideDone)),
        },
        {
          label: selected ? "Stop selecting" : "Select items",
          detail: "Tick, mark at home or delete in bulk",
          icon: "select",
          run: () => setSelected(selected ? null : new Set()),
        },
        ...totals.aisles.map(({ key, name, aisle }): Action => ({
          label: `Show ${name.toLowerCase()}`,
          detail: aisle,
          icon: `food-${key}`,
          run: () => showCategory(key),
        })),
        ...Object.entries(SORTS).map(([key, name]): Action => ({
          label: `Sort: ${name.toLowerCase()}`,
          detail: sort === key ? "Current sort" : "Sort the list",
          icon: "sort",
          run: () => {
            setSort(key as Sort);
            scrollTo("list-title");
          },
        })),
      ]
    : [];
  const weekActions = weeks.map(({ label, run }): Action => ({
    label: `Go to ${label.split(" · ")[0]!.toLowerCase()}`,
    detail: label.split(" · ")[1],
    icon: "calendar",
    run: run!,
  }));
  const { setPageCommands } = useContext(PaletteContext);
  useEffect(() => {
    setPageCommands((typed) =>
      groceryCommands(typed, {
        items: list && items,
        foods,
        text,
        onQuickAdd: quickAdd,
        onShow: show,
        actions: [...listActions, ...weekActions],
      }),
    );
    return () => setPageCommands(null);
  });

  return (
    <>
      <main className={ui.page}>
        <GroceriesBar
          isoWeek={isoWeek}
          thisWeek={thisWeek}
          detail={
            view.status !== "ready"
              ? null
              : list
                ? plural(items.length, "item")
                : "no list yet"
          }
          weeks={weeks}
          wide={wide}
          hasList={list !== null}
          hasItems={totals.toBuy > 0}
          search={search}
          query={query}
          onQuery={setQuery}
          onWeek={goToWeek}
          onStore={() => setStoreMode(true)}
          onAdd={() => openAdd()}
        />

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
          {list?.stock && (
            <StockNote
              stock={list.stock}
              home={home}
              bought={bought.length}
              onSubtract={(next) => void fridge.subtract(next)}
              onChoose={() => setDialog({ kind: "inFull" })}
              onFridge={() => navigate(`/fridge/${isoWeek}`)}
              onFinish={openPutAway}
            />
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
          {list?.isStale && (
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
                  onClick={() => setDialog({ kind: "regenerate" })}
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
          {view.status === "ready" && !list && (plan.data || plan.failed) && (
            <EmptyWeek
              isoWeek={isoWeek}
              preview={plan.data}
              atHome={
                home && plan.data
                  ? home.planned - plan.data.items.length
                  : totals.atHome
              }
              saving={groceries.saving}
              onGenerate={() => void generate("create")}
              onPlan={() => navigate(`/plan/${isoWeek}`)}
              onCopyPlan={
                isoWeek > thisWeek ? () => void copyWeek() : undefined
              }
            />
          )}
          {list && (
            <Hero
              list={list}
              items={items}
              totals={totals}
              atHome={atHome}
              before={before && totalsOf(onList(before))}
              thisWeek={thisWeek}
              category={category}
              onCategory={showCategory}
              onAdvice={onAdvice}
            />
          )}
          {list && wide && (
            <ListSection
              list={list}
              items={items}
              totals={totals}
              filters={filters}
              onFilters={changeFilters}
              sort={sort}
              onSort={setSort}
              selected={selected}
              onSelected={setSelected}
              waitingIds={groceries.waitingIds}
              newKeys={newKeys}
              addedKeys={addedKeys}
              actions={actions}
              onEdit={(item) => setDialog({ kind: "item", item })}
              onPrice={(item) => setDialog({ kind: "price", item })}
              atHome={atHome}
              homeOf={(item) =>
                (!item.atHome &&
                  home?.foods.find(
                    ({ food }) => food.id === item.ingredientId,
                  )) ||
                null
              }
              onInFull={
                subtracts
                  ? (food, isInFull) => void fridge.buyInFull(food, isInFull)
                  : null
              }
              onAddWord={() => openAdd(query.trim())}
              onLeaveTop={() => search.current!.focus()}
            >
              <div className={banner.bannerActs}>
                <MenuButton
                  className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                  label="Copy list"
                  title="Copy as text"
                  items={copies}
                >
                  <Icon name="copy" />
                  Copy list
                </MenuButton>
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm} ${list.isStale ? styles.isDue : ""}`}
                  aria-keyshortcuts="R"
                  onClick={() => setDialog({ kind: "regenerate" })}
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
          {list && !wide && (
            <PhoneList
              items={items}
              weekLabel={weekName.toLowerCase()}
              query={query}
              waitingIds={groceries.waitingIds}
              actions={actions}
              onAdd={() => openAdd()}
            />
          )}
          {list && !!spending.data?.length && (
            <Insights
              weeks={spending.data}
              items={items}
              isoWeek={isoWeek}
              onCategory={showCategory}
              onItem={show}
              onWeek={goToWeek}
            />
          )}
        </div>
      </main>
      {storeMode && list && (
        <StoreMode
          weekName={weekName}
          items={items}
          totals={totals}
          actions={actions}
          connection={connection}
          pending={groceries.pending}
          waitingIds={groceries.waitingIds}
          onFinish={list.stock ? openPutAway : null}
          onClose={() => setStoreMode(false)}
        />
      )}
      {dialog?.kind === "item" && (
        <ItemDialog
          item={dialog.item}
          name={dialog.name}
          weekName={weekName.toLowerCase()}
          items={items}
          foods={foods}
          onSave={(own) => {
            closeDialog();
            void (dialog.item
              ? actions.edit(dialog.item, own)
              : actions.add(own));
          }}
          onDelete={() => {
            closeDialog();
            void actions.remove([dialog.item!]);
          }}
          onShow={show}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "price" && (
        <PriceDialog
          item={dialog.item}
          food={foods.find(({ id }) => id === dialog.item.ingredientId) ?? null}
          onSavePack={(price) =>
            actions.pricePack(
              foods.find(({ id }) => id === dialog.item.ingredientId)!,
              price,
            )
          }
          onSaveOwn={(cents) => {
            closeDialog();
            void actions.priceOwn(dialog.item, cents);
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "regenerate" && list && (
        <RegenerateDialog
          list={list}
          items={items}
          next={plan.data && plan.data.items.map(asItem)}
          failed={plan.failed || problem !== null}
          saving={groceries.saving}
          onApply={() => void generate("regenerate")}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "inFull" && home && (
        <InFullDialog
          foods={home.foods}
          onInFull={(food, isInFull) => void fridge.buyInFull(food, isInFull)}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "putAway" && (
        <PutAwayDialog
          bought={bought}
          week={fridge.week}
          isOnline={fridge.isOnline}
          isSaving={fridge.saving}
          failure={fridge.failure}
          onSave={(added) =>
            void fridge.putAway(bought, added).then((isSaved) => {
              if (!isSaved) return;
              closeDialog();
              setStoreMode(false);
              setSelected(null);
            })
          }
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "copy" && (
        <CopyDialog
          title="Copy the list"
          label="List as text"
          text={dialog.text}
          onClose={closeDialog}
        />
      )}
      <Toasts toasts={actions.toasts} onClose={actions.closeToast} />
    </>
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
