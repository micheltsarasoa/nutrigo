import type { ShoppingList } from "@nutrigo/shared";
import { type ReactNode, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { shortDate, weekNumberOf } from "../shared/dates.ts";
import { MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { builtAt } from "./built-at.ts";
import { CATEGORIES } from "./categories.ts";
import { GroceryTable } from "./GroceryTable.tsx";
import type { ItemPatch } from "./ItemRow.tsx";
import styles from "./List.module.css";
import {
  type Filters,
  filterItems,
  type GroceryItem,
  type Sort,
  sortItems,
  SORTS,
  statusOf,
  type Totals,
} from "./list.ts";

type Props = {
  list: ShoppingList;
  items: GroceryItem[];
  totals: Totals;
  filters: Filters;
  onFilters: (change: Partial<Filters>) => void;
  onChange: (items: GroceryItem[], patch: ItemPatch) => void;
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
  onChange,
  children,
}: Props) {
  const [sort, setSort] = useState<Sort>("aisle");
  const { query, category, hideDone } = filters;
  const found = filterItems(items, { ...filters, category: null });
  const shown = sortItems(filterItems(items, filters), sort);
  const built = builtAt(list.generatedAt);
  const tabs = [
    { key: null, name: "All" },
    ...CATEGORIES.filter(({ key }) => items.some((i) => i.category === key)),
  ];
  const clearFilters = () =>
    onFilters({ query: "", category: null, hideDone: false });
  return (
    <section className={styles.lhead} aria-labelledby="list-title">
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
      <div className={styles.ltools}>
        <div className={styles.tabs} role="group" aria-label="Category">
          {tabs.map(({ key, name }) => {
            const inside = found.filter((i) => !key || i.category === key);
            const left = inside.filter((i) => statusOf(i) === "pending").length;
            return (
              <button
                key={name}
                type="button"
                className={styles.tab}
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
        <span className={styles.ltoolsSp} />
        <label
          className={styles.swtog}
          title="Hides what is in the basket and what you have at home"
        >
          <input
            type="checkbox"
            role="switch"
            checked={hideDone}
            onChange={(event) => onFilters({ hideDone: event.target.checked })}
          />
          <span>Hide purchased</span>
        </label>
        <button type="button" className={styles.fchip}>
          <Icon name="select" />
          Select
        </button>
        <MenuButton
          className={styles.sortbtn}
          label={`Sort: ${SORTS[sort]}`}
          title="Sort the list"
          items={Object.entries(SORTS).map(([key, label]) => ({
            label,
            icon: key === sort ? "check" : "sort",
            run: () => setSort(key as Sort),
          }))}
        >
          <Icon name="sort" />
          Sort <b>{SORTS[sort]}</b>
        </MenuButton>
      </div>
      <div className={styles.lbar}>
        <p className={styles.resline} aria-live="polite">
          <span>
            <b>{shown.length}</b> of {plural(items.length, "item")}
            {query.trim() && ` matching “${query.trim()}”`}
          </span>
          {(query.trim() || category) && (
            <button
              type="button"
              className={styles.linkSm}
              onClick={clearFilters}
            >
              Show all
            </button>
          )}
          <span className={styles.reslineK}>
            {totals.bought} of {totals.toBuy} purchased · {totals.atHome} at
            home
          </span>
        </p>
      </div>
      <GroceryTable
        items={shown}
        totals={totals}
        byAisle={sort === "aisle"}
        word={query.trim().split(/\s+/)[0]!}
        onChange={onChange}
        onClearFilters={clearFilters}
      />
    </section>
  );
}
