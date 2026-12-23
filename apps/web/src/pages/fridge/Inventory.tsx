import type { Place } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import { Arrow, MealsPop, UsesSummary } from "../shared/MealsPop.tsx";
import { plural } from "../shared/plural.ts";
import { Empty, Tab, Tag, UseBy } from "./bits.tsx";
import {
  type Filter,
  inView,
  passes,
  placeName,
  PLACES,
  type Row,
  type Sort,
  soonest,
  SORTS,
  sortRows,
  type View,
} from "./fridge.ts";
import styles from "./FridgePage.module.css";
import { useText } from "./use-text.ts";

type Props = {
  rows: Row[];
  view: View;
  filter: Filter;
  sort: Sort;
  query: string;
  today: string;
  hasMeals: boolean;
  onFilter: (filter: Filter) => void;
  onSort: (sort: Sort) => void;
  onReset: () => void;
  onOpen: (row: Row) => void;
  onAdd: () => void;
  onPlan: () => void;
};

/** What is at home, or what is to buy, with its tabs. */
export function Inventory({
  rows,
  view,
  filter,
  sort,
  query,
  today,
  hasMeals,
  onFilter,
  onSort,
  onReset,
  onOpen,
  onAdd,
  onPlan,
}: Props) {
  const isBuying = view === "buy";
  const all = inView(rows, view, query);
  const place = PLACES.find(({ key }) => key === filter)?.key;
  const shown = sortRows(
    all.filter((row) => passes(row, filter)),
    sort,
    place,
  );
  const sorts = SORTS[view];
  const countOf = (one: Filter) => all.filter((row) => passes(row, one)).length;
  const tab = (one: Filter, label: string, icon?: Place) => (
    <Tab
      key={one}
      isOn={filter === one}
      count={countOf(one)}
      onClick={() => onFilter(one)}
    >
      {icon && <Icon name={icon} />}
      {label}
    </Tab>
  );
  return (
    <div className={styles.panel}>
      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {isBuying ? (
            (["All", "Partial", "Missing"] as const).map((one) => tab(one, one))
          ) : filter === "All" || place ? (
            <>
              {tab("All", "All")}
              {PLACES.map(({ key, name }) => tab(key, name, key))}
            </>
          ) : (
            <Tab isOn onClick={() => onFilter("All")}>
              {filter} <Icon name="close" />
            </Tab>
          )}
        </div>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm} ${styles.sort}`}
          aria-label={`Sort: ${sort}. Change order`}
          onClick={() =>
            onSort(sorts[(sorts.indexOf(sort) + 1) % sorts.length]!)
          }
        >
          <Icon name="sort" />
          <span>{sort}</span>
        </button>
      </div>
      <div
        className={styles.table}
        role="region"
        aria-label="Inventory table"
        tabIndex={0}
      >
        {shown.length > 0 ? (
          <>
            <Head isBuying={isBuying} />
            {shown.map((row) => (
              <FoodRow
                key={row.food.id}
                row={row}
                isBuying={isBuying}
                place={place}
                today={today}
                onOpen={() => onOpen(row)}
              />
            ))}
          </>
        ) : query || filter !== "All" ? (
          <Empty
            title="No matches"
            text="Try another search or filter."
            action="Clear filters"
            onAction={onReset}
          />
        ) : isBuying ? (
          <Empty
            title="Nothing to buy"
            text={
              hasMeals
                ? "Your stock covers every planned meal."
                : "Plan meals to see what’s missing."
            }
            action="View plan"
            onAction={onPlan}
          />
        ) : (
          <Empty
            title="Your fridge is empty"
            text="Choose an ingredient to get started."
            action="Add to stock"
            onAction={onAdd}
          />
        )}
      </div>
    </div>
  );
}

const Head = ({ isBuying }: { isBuying: boolean }) => (
  <div className={styles.rowhead}>
    {[
      "Ingredient",
      isBuying ? "In stock" : "Location",
      isBuying ? "To buy" : "In stock",
      "Use by",
      "Needed",
      "Needed for",
      isBuying ? "Estimate" : "Plan",
    ].map((heading) => (
      <span key={heading}>{heading}</span>
    ))}
  </div>
);

type RowProps = {
  row: Row;
  isBuying: boolean;
  place: Place | undefined;
  today: string;
  onOpen: () => void;
};

function FoodRow({ row, isBuying, place, today, onOpen }: RowProps) {
  const { amount, money } = useText();
  const { food, stock, inStock, need, status } = row;
  const here = place
    ? stock.find((item) => item.place === place)!.grams
    : inStock;
  const category = categoryInfo(food.category).name;
  return (
    <div
      className={styles.rowitem}
      // The name is the button for the keyboard. The mouse can use the whole row.
      onClick={(event) => {
        const target = event.target as Element;
        if (!target.closest("button, [popover]")) onOpen();
      }}
    >
      <button
        type="button"
        className={styles.rowname}
        aria-label={`${isBuying ? "Update stock for" : "Edit"} ${food.name}, ${category}`}
        onClick={onOpen}
      >
        <FoodThumb category={food.category} />
        <span>
          <b>{food.name}</b> <small>{category}</small>
        </span>
      </button>
      <span className={styles.loc}>
        {isBuying
          ? amount(food, inStock)
          : stock.length > 1
            ? `${stock.length} places`
            : placeName(stock[0]!.place)}
      </span>
      <span>
        <b>{amount(food, isBuying ? need!.toBuy : here)}</b>
        {isBuying && need!.packs !== null && (
          <small>{plural(need!.packs, "pack")}</small>
        )}
      </span>
      <span>
        <UseBy date={soonest(row, place)} today={today} />
      </span>
      <span className={styles.demand}>
        {need?.needed ? amount(food, need.needed) : "—"}
      </span>
      <NeededFor row={row} />
      <span>
        {isBuying ? (
          need!.cents === null ? (
            "No price"
          ) : (
            money(need!.cents)
          )
        ) : status === "Covered" ? (
          <Tag kind="ready">Covered</Tag>
        ) : (
          <Tag kind={status === "Unused" ? undefined : "low"}>{status}</Tag>
        )}
      </span>
      <Icon name={isBuying ? "add" : "edit"} />
    </div>
  );
}

function NeededFor({ row: { food, uses, need } }: { row: Row }) {
  const { amount, money } = useText();
  if (!uses.length) return <span className={styles.noUse}>—</span>;
  const { name: label, category } = food;
  return (
    <MealsPop
      id={food.id}
      className={styles.used}
      food={{ label, category }}
      summary={`${amount(food, need!.needed)} for ${plural(uses.length, "planned meal")}`}
      uses={uses.map(({ meal, grams }) => ({
        ...meal,
        servings: meal.recipe && plural(meal.servings, "serving"),
        amount: amount(food, grams),
      }))}
      foot={
        <>
          <span>In stock</span>
          <b>{amount(food, need!.inStock)}</b>
          <Arrow />
          <b>
            {need!.toBuy ? `${amount(food, need!.toBuy)} to buy` : "Covered"}
          </b>
          {need!.toBuy > 0 &&
            need!.cents !== null &&
            ` · ${plural(need!.packs!, "pack")} · ${money(need!.cents)}`}
        </>
      }
    >
      <UsesSummary
        uses={uses.map(({ meal }) => meal)}
        category={category}
        className={styles.stk}
      />
    </MealsPop>
  );
}
