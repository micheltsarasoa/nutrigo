import type { ShoppingItem, ShoppingList } from "@nutrigo/shared";
import { type ReactNode, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { shortDate, weekNumberOf } from "../shared/dates.ts";
import tools from "../shared/ListTools.module.css";
import { MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { builtAt } from "./built-at.ts";
import { CATEGORIES } from "../shared/categories.ts";
import { BulkBar } from "./BulkBar.tsx";
import { GroceryTable } from "./GroceryTable.tsx";
import styles from "./List.module.css";
import {
  type Filters,
  filterItems,
  keyOf,
  type Sort,
  sortItems,
  SORTS,
  statusOf,
  type Totals,
} from "./list.ts";
import { askPrice, type RowHandlers } from "./row-menu.ts";
import type { GroceryActions } from "./use-grocery-actions.ts";

type Props = {
  list: ShoppingList;
  items: ShoppingItem[];
  totals: Totals;
  filters: Filters;
  onFilters: (change: Partial<Filters>) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  /** The keys of the selected rows. Null when the rows can't be selected. */
  selected: ReadonlySet<string> | null;
  onSelected: (keys: ReadonlySet<string> | null) => void;
  waitingIds: ReadonlySet<number>;
  /** The rows to point at, and the ones the last update added. */
  newKeys: ReadonlySet<string>;
  addedKeys: ReadonlySet<string>;
  actions: GroceryActions;
  onEdit: (item: ShoppingItem) => void;
  onPrice: (item: ShoppingItem) => void;
  homeOf: RowHandlers["homeOf"];
  onInFull: RowHandlers["onInFull"];
  /** The foods at home. */
  atHome: number;
  /** Adds the searched word to the list. */
  onAddWord: () => void;
  /** ↑ on the first row. */
  onLeaveTop: () => void;
  /** Copy list and Regenerate. */
  children: ReactNode;
};

/** The shopping list: its tabs and filters, then the table. */
export function ListSection({
  list,
  items,
  totals,
  filters,
  onFilters,
  sort,
  onSort,
  selected,
  onSelected,
  waitingIds,
  newKeys,
  addedKeys,
  actions,
  onEdit,
  onPrice,
  homeOf,
  onInFull,
  atHome,
  onAddWord,
  onLeaveTop,
  children,
}: Props) {
  /** Just ticked: it stays in place until its price is typed or skipped. */
  const [payingKey, setPayingKey] = useState<string | null>(null);
  const { query, category, hideDone } = filters;
  const found = filterItems(items, { ...filters, category: null });
  const inPlace = items.map((item) =>
    keyOf(item) === payingKey ? { ...item, purchasedAt: null } : item,
  );
  const byKey = new Map(items.map((item) => [keyOf(item), item]));
  const shown = sortItems(filterItems(inPlace, filters), sort).map((item) =>
    byKey.get(keyOf(item))!,
  );
  const chosen = shown.filter((item) => selected?.has(keyOf(item)));

  function onTick(item: ShoppingItem) {
    const asks = !item.purchasedAt && item.actualCostCents === null;
    setPayingKey(asks ? keyOf(item) : null);
    void actions.tick(item);
    if (asks) askPrice(item);
  }
  // Later, so a click elsewhere lands before the rows move.
  const onPaid = () => setTimeout(() => setPayingKey(null), 200);

  const built = builtAt(list.generatedAt);
  const tabs = [
    { key: null, name: "All" },
    ...CATEGORIES.filter(({ key }) => items.some((i) => i.category === key)),
  ];
  const clearFilters = () =>
    onFilters({ query: "", category: null, hideDone: false });
  return (
    <section className={tools.lhead} aria-labelledby="list-title">
      <div className={ui.sectionHead}>
        <div>
          <h2 className={ui.sectionTitle} id="list-title">
            Shopping list
          </h2>
          <p className={ui.sectionSub}>
            Built from the week {weekNumberOf(list.isoWeek)} plan on{" "}
            {shortDate(built.date)} at {built.time} · quantities merged per
            ingredient, rounded up to whole packs
          </p>
        </div>
        {children}
      </div>
      <div className={tools.ltools}>
        <div className={tools.tabs} role="group" aria-label="Category">
          {tabs.map(({ key, name }) => {
            const inside = found.filter((i) => !key || i.category === key);
            const left = inside.filter((i) => statusOf(i) === "pending").length;
            return (
              <button
                key={name}
                type="button"
                className={tools.tab}
                aria-pressed={category === key}
                title={`${left} to buy`}
                onClick={() => onFilters({ category: key })}
              >
                {key && <Icon name={`food-${key}`} />}
                {name}
                <span>{inside.length}</span>
              </button>
            );
          })}
        </div>
        <span className={tools.ltoolsSp} />
        <label
          className={styles.swtog}
          title="Hides what is in the basket and what you have at home"
        >
          <input
            type="checkbox"
            role="switch"
            checked={hideDone}
            aria-keyshortcuts="H"
            onChange={(event) => onFilters({ hideDone: event.target.checked })}
          />
          <span>Hide purchased</span>
        </label>
        <button
          type="button"
          className={tools.fchip}
          aria-pressed={selected !== null}
          onClick={() => onSelected(selected ? null : new Set())}
        >
          <Icon name="select" />
          Select
        </button>
        <MenuButton
          className={tools.sortbtn}
          label={`Sort: ${SORTS[sort]}`}
          title="Sort the list"
          items={Object.entries(SORTS).map(([key, label]) => ({
            label,
            icon: key === sort ? "check" : "sort",
            run: () => onSort(key as Sort),
          }))}
        >
          <Icon name="sort" />
          Sort <b>{SORTS[sort]}</b>
        </MenuButton>
      </div>
      <div className={tools.lbar}>
        <p className={tools.resline} aria-live="polite">
          <span>
            <b>{shown.length}</b> of {plural(items.length, "item")}
            {query.trim() && ` matching “${query.trim()}”`}
          </span>
          {(query.trim() || category) && (
            <button type="button" className={ui.linkSm} onClick={clearFilters}>
              Show all
            </button>
          )}
          <span className={styles.reslineK}>
            {totals.bought} of {totals.toBuy} purchased · {atHome} at home
          </span>
        </p>
      </div>
      <GroceryTable
        items={shown}
        totals={totals}
        byAisle={sort === "aisle"}
        word={query.trim().split(/\s+/)[0]!}
        selected={selected}
        onSelect={(keys) => onSelected(new Set(keys))}
        payingKey={payingKey}
        onPaid={onPaid}
        waitingIds={waitingIds}
        newKeys={newKeys}
        addedKeys={addedKeys}
        handlers={{ actions, onTick, onEdit, onPrice, homeOf, onInFull }}
        onClearFilters={clearFilters}
        onAddWord={onAddWord}
        onLeaveTop={onLeaveTop}
      />
      {chosen.length > 0 && (
        <BulkBar
          selected={chosen}
          hasAll={chosen.length === shown.length}
          onSelectAll={() =>
            onSelected(
              new Set(chosen.length === shown.length ? [] : shown.map(keyOf)),
            )
          }
          onClose={() => onSelected(null)}
          actions={actions}
        />
      )}
    </section>
  );
}
