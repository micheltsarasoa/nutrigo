import type { Category } from "@nutrigo/shared";
import { Fragment } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { plural } from "../shared/plural.ts";
import { type ItemPatch, ItemRow } from "./ItemRow.tsx";
import styles from "./List.module.css";
import type { GroceryItem, Totals } from "./list.ts";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  /** The rows to show, in order. */
  items: GroceryItem[];
  /** Of the whole list. */
  totals: Totals;
  /** A heading before each category. */
  byAisle: boolean;
  word: string;
  onChange: (items: GroceryItem[], patch: ItemPatch) => void;
  onClearFilters: () => void;
};

export function GroceryTable({
  items,
  totals,
  byAisle,
  word,
  onChange,
  onClearFilters,
}: Props) {
  const tickAll = (category: Category) =>
    onChange(
      items.filter(
        (item) =>
          item.category === category && !item.atHome && !item.purchasedAt,
      ),
      { purchased: true },
    );
  return (
    <div className={styles.gcard}>
      <table className={styles.gtable} aria-label="Shopping list">
        <thead>
          <tr>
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
        <tbody>
          {items.map((item, i) => (
            <Fragment key={item.id}>
              {byAisle && item.category !== items[i - 1]?.category && (
                <AisleHead
                  category={item.category}
                  totals={totals}
                  onTickAll={() => tickAll(item.category)}
                />
              )}
              <ItemRow
                item={item}
                position={i}
                word={word}
                onChange={(patch) => onChange([item], patch)}
              />
            </Fragment>
          ))}
        </tbody>
      </table>
      {!items.length && (
        <div className={styles.lempty}>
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
          </div>
        </div>
      )}
      <Foot totals={totals} />
    </div>
  );
}

type AisleHeadProps = {
  category: Category;
  totals: Totals;
  onTickAll: () => void;
};

function AisleHead({ category, totals, onTickAll }: AisleHeadProps) {
  const { money } = useAmounts();
  const aisle = totals.aisles.find(({ key }) => key === category);
  if (!aisle) return null; // everything in it is at home
  const { count, bought } = aisle;
  return (
    <tr className={`${styles.ghead} ${aisle.colour}`}>
      <td colSpan={9}>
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
