import type { Category, ShoppingItem } from "@nutrigo/shared";
import { Fragment, type KeyboardEvent, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { plural } from "../shared/plural.ts";
import { ItemRow } from "./ItemRow.tsx";
import tools from "../shared/ListTools.module.css";
import styles from "./List.module.css";
import { keyOf, type Totals } from "./list.ts";
import { askPrice, type RowHandlers } from "./row-menu.ts";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  /** The rows to show, in order. */
  items: ShoppingItem[];
  /** Of the whole list. */
  totals: Totals;
  /** A heading before each category. */
  byAisle: boolean;
  word: string;
  /** The keys of the selected rows. Null when the rows can't be selected. */
  selected: ReadonlySet<string> | null;
  onSelect: (keys: string[]) => void;
  /** The row that waits for its price. */
  payingKey: string | null;
  onPaid: () => void;
  waitingIds: ReadonlySet<number>;
  /** The rows to point at, and the ones the last update added. */
  newKeys: ReadonlySet<string>;
  addedKeys: ReadonlySet<string>;
  handlers: RowHandlers;
  onClearFilters: () => void;
  /** Adds the searched word to the list. */
  onAddWord: () => void;
  /** ↑ on the first row. */
  onLeaveTop: () => void;
};

export function GroceryTable({
  items,
  totals,
  byAisle,
  word,
  selected,
  onSelect,
  payingKey,
  onPaid,
  waitingIds,
  newKeys,
  addedKeys,
  handlers,
  onClearFilters,
  onAddWord,
  onLeaveTop,
}: Props) {
  const { actions } = handlers;
  const [lastKey, setLastKey] = useState<string | null>(null);
  const keys = items.map(keyOf);
  const currentKey = lastKey && keys.includes(lastKey) ? lastKey : keys[0];
  const toggle = (key: string) => {
    const next = new Set(selected);
    if (!next.delete(key)) next.add(key);
    onSelect([...next]);
  };
  const hasAll = selected !== null && keys.every((key) => selected.has(key));

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const row = event.target as HTMLElement;
    const at = keys.findIndex((key) => row.id === `item-${key}`);
    // Not on a row, but in one of its fields.
    if (at < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const item = items[at]!;
    const isOwn = item.ingredientId === null;
    const go = (to: number) => () => focusRow(keys[to]);
    const run: Record<string, () => void> = {
      ArrowDown: go(at + 1),
      ArrowUp: at ? go(at - 1) : onLeaveTop,
      Home: go(0),
      End: go(items.length - 1),
      " ": () =>
        selected
          ? toggle(keyOf(item))
          : !item.atHome && void actions.tick(item),
      p: () => askPrice(item),
      Enter: () => askPrice(item),
      "+": () => void actions.step(item, 1),
      "=": () => void actions.step(item, 1),
      "-": () => void actions.step(item, -1),
      e: () => (isOwn ? handlers.onEdit(item) : handlers.onPrice(item)),
      Delete: () => {
        if (!isOwn && !item.noLongerInPlan) return;
        focusRow(keys[at + 1] ?? keys[at - 1]);
        void actions.remove([item]);
      },
    };
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!run[key]) return;
    event.preventDefault();
    run[key]();
  }
  const tickAll = (category: Category) =>
    void actions.tickMany(items.filter((item) => item.category === category));
  return (
    <div className={styles.gcard}>
      <table
        className={`${styles.gtable} ${selected ? styles.isSel : ""}`}
        aria-label="Shopping list"
      >
        <thead>
          <tr>
            {selected && (
              <th className={styles.cSel}>
                <input
                  type="checkbox"
                  className={styles.cbx}
                  aria-label="Select every row shown"
                  checked={hasAll}
                  ref={(node) => {
                    if (node) node.indeterminate = !hasAll && selected.size > 0;
                  }}
                  onChange={() => onSelect(hasAll ? [] : keys)}
                />
              </th>
            )}
            <th className={styles.cTick}>
              <span className={ui.srOnly}>Purchased</span>
            </th>
            <th className={styles.cName}>Item</th>
            <th className={styles.cQty}>
              Quantity <small>merged in g</small>
            </th>
            <th className={styles.cFor}>Needed for</th>
            <th className={styles.cKcal}>kcal</th>
            <th className={styles.cEst}>
              Estimate <small>whole packs</small>
            </th>
            <th className={styles.cPaid}>Paid</th>
            <th className={styles.cSt}>Status</th>
            <th className={styles.cAct}>
              <span className={ui.srOnly}>Actions</span>
            </th>
          </tr>
        </thead>
        <tbody
          onKeyDown={onKeyDown}
          onFocus={(event) => {
            const row = event.target.closest("tr");
            if (row) setLastKey(row.id.replace("item-", ""));
          }}
        >
          {items.map((item, i) => (
            <Fragment key={keyOf(item)}>
              {byAisle && item.category !== items[i - 1]?.category && (
                <AisleHead
                  category={item.category}
                  columns={selected ? 10 : 9}
                  totals={totals}
                  onTickAll={() => tickAll(item.category)}
                />
              )}
              <ItemRow
                item={item}
                position={i}
                word={word}
                isSelected={selected && selected.has(keyOf(item))}
                onSelect={() => toggle(keyOf(item))}
                isPaying={keyOf(item) === payingKey}
                onPaid={onPaid}
                isWaiting={waitingIds.has(item.id)}
                isNew={newKeys.has(keyOf(item))}
                isAdded={addedKeys.has(keyOf(item))}
                isCurrent={keyOf(item) === currentKey}
                handlers={handlers}
              />
            </Fragment>
          ))}
        </tbody>
      </table>
      {!items.length && (
        <div className={tools.lempty}>
          <EmptyBasket />
          <strong>
            {totals.isDone
              ? "Everything is in the basket"
              : `Nothing matches${word ? ` “${word}”` : ""}`}
          </strong>
          <div>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost}`}
              onClick={onClearFilters}
            >
              Show every item
            </button>
            {word && (
              <button
                type="button"
                className={`${ui.btn} ${ui.btnPrimary}`}
                onClick={onAddWord}
              >
                <Icon name="add" />
                Add “{word}”
              </button>
            )}
          </div>
        </div>
      )}
      <Foot totals={totals} />
    </div>
  );
}

/** Puts the focus on a row: now, or once a new row is on the page. */
export function focusRow(key: string | undefined) {
  const focus = () => {
    const row = document.getElementById(`item-${key}`);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
    return row;
  };
  if (!focus()) requestAnimationFrame(focus);
}

type AisleHeadProps = {
  category: Category;
  columns: number;
  totals: Totals;
  onTickAll: () => void;
};

function AisleHead({ category, columns, totals, onTickAll }: AisleHeadProps) {
  const { money } = useAmounts();
  const aisle = totals.aisles.find(({ key }) => key === category);
  if (!aisle) return null; // everything in it is at home
  const { count, bought } = aisle;
  return (
    <tr className={`${styles.ghead} ${aisle.colour}`}>
      <td colSpan={columns}>
        <div className={styles.gh}>
          <span className={styles.ghChip}>
            <Icon name={`food-${category}`} />
          </span>
          <b>{aisle.aisle}</b>
          <span className={styles.ghN}>
            {bought} of {count}
          </span>
          <span className={styles.ghBar} aria-hidden="true">
            <i style={{ width: `${(bought / count) * 100}%` }} />
          </span>
          <span className={styles.ghSp} />
          <span className={styles.ghEst}>~{money(aisle.estimate)}</span>
          {bought < count ? (
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
              onClick={onTickAll}
            >
              <Icon name="check" />
              Tick all {count - bought}
            </button>
          ) : (
            <span className={styles.ghDone}>
              <Icon name="check" />
              All in the basket
            </span>
          )}
        </div>
      </td>
    </tr>
  );
}

function Foot({ totals }: { totals: Totals }) {
  const { money, signedMoney } = useAmounts();
  const { estimate, unpriced, paid, priced, bought, left, toBuy } = totals;
  const gap = paid - totals.estimateOfPaid;
  return (
    <div className={styles.gfoot}>
      <div className={styles.gf}>
        <span className={styles.gfK}>Estimated</span>
        <b>~{money(estimate)}</b>
        {unpriced > 0 && (
          <span className={styles.gfWarn}>
            <Icon name="alert" />
            estimate excludes {plural(unpriced, "item")}
          </span>
        )}
      </div>
      <div className={styles.gf}>
        <span className={styles.gfK}>Paid</span>
        <b>{money(paid)}</b>
        <small>
          on {priced} of {bought} purchased
          {priced > 0 && (
            <>
              {" · "}
              <span
                className={`${styles.dk} ${gap > 0 ? styles.up : styles.down}`}
              >
                {signedMoney(gap)} vs their estimate
              </span>
            </>
          )}
        </small>
      </div>
      <div className={styles.gf}>
        <span className={styles.gfK}>Still to buy</span>
        <b>~{money(left)}</b>
        <small>{plural(toBuy - bought, "item")}</small>
      </div>
      <span className={styles.gfSp} />
      <span className={styles.gfNote}>
        <Icon name="scale" />
        Estimates round up to whole packs: 180 g of a 500 g pack costs the full
        pack
      </span>
    </div>
  );
}

const EmptyBasket = () => (
  <svg
    viewBox="0 0 120 96"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <ellipse className={styles.a} cx="60" cy="62" rx="48" ry="26" />
    <path
      className={styles.b}
      d="M22 40h76l-7 34a8 8 0 0 1-8 6H37a8 8 0 0 1-8-6zM42 40 52 18M78 40 68 18M48 54v12M60 54v12M72 54v12"
    />
  </svg>
);
