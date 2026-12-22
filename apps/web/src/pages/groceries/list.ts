import type { Category, MealType, ShoppingItem, Unit } from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";
import { CATEGORIES, categoryInfo } from "./categories.ts";

/** What the page shows about an item besides the item itself. */
export type Detail = {
  secondName: string | null;
  /** Null for the owner's own items. */
  kcal: number | null;
  /** What to buy, and the share of it the plan doesn't use (0 to 1). */
  packs: { count: number; quantity: number; unit: Unit; unused: number } | null;
  /** About how many pieces the grams are. */
  pieces: number | null;
  /** Planned meals that need it. */
  meals: number;
  /** Also planned on its own, outside a recipe. */
  alone: boolean;
  recipes: { drawing: string | null; meal: MealType }[];
  note: string | null;
};
export type GroceryItem = ShoppingItem & { detail?: Detail };

export type Status = "pending" | "bought" | "home";
export const statusOf = (item: ShoppingItem): Status =>
  item.atHome ? "home" : item.purchasedAt ? "bought" : "pending";

/** In cents: what was paid, or the estimate. */
export const costOf = (item: ShoppingItem) =>
  item.actualCostCents ?? item.estCostCents ?? 0;

/** Money is in cents. What is at home counts only in `count`, `atHome` and `kcal`. */
export function totalsOf(items: GroceryItem[]) {
  const toBuy = items.filter((item) => !item.atHome);
  const bought = toBuy.filter((item) => item.purchasedAt);
  const priced = bought.filter((item) => item.actualCostCents !== null);
  const estimate = (some: GroceryItem[]) =>
    sum(some, (item) => item.estCostCents ?? 0);
  return {
    count: items.length,
    toBuy: toBuy.length,
    bought: bought.length,
    atHome: items.length - toBuy.length,
    /** Nothing left to buy. */
    isDone: toBuy.length > 0 && bought.length === toBuy.length,
    estimate: estimate(toBuy),
    unpriced: toBuy.filter((item) => item.estCostCents === null).length,
    left: estimate(toBuy.filter((item) => !item.purchasedAt)),
    paid: sum(priced, (item) => item.actualCostCents ?? 0),
    priced: priced.length,
    estimateOfPaid: estimate(priced),
    kcal: sum(items, (item) => item.detail?.kcal ?? 0),
    aisles: CATEGORIES.flatMap((category) => {
      const inside = toBuy.filter((item) => item.category === category.key);
      if (!inside.length) return [];
      return {
        ...category,
        count: inside.length,
        bought: inside.filter((item) => item.purchasedAt).length,
        estimate: estimate(inside),
        cost: sum(inside, costOf),
      };
    }),
  };
}
export type Totals = ReturnType<typeof totalsOf>;

const sum = <T>(all: T[], value: (one: T) => number) =>
  all.reduce((total, one) => total + value(one), 0);

export type Filters = {
  query: string;
  category: Category | null;
  /** Leaves out what is bought or at home. */
  hideDone: boolean;
};

export const filterItems = (
  items: GroceryItem[],
  { query, category, hideDone }: Filters,
) =>
  items.filter((item) => {
    const text = fold(
      [
        item.label,
        item.detail?.secondName,
        item.detail?.note,
        categoryInfo(item.category).name,
      ].join(" "),
    );
    return (
      (!category || item.category === category) &&
      (!hideDone || statusOf(item) === "pending") &&
      fold(query)
        .split(/\s+/)
        .every((word) => text.includes(word))
    );
  });

export const SORTS = {
  aisle: "Aisle",
  name: "Name A–Z",
  cost: "Cost, highest first",
  quantity: "Quantity, largest first",
  status: "To buy first",
} as const;
export type Sort = keyof typeof SORTS;

const STATUS_ORDER: Status[] = ["pending", "bought", "home"];

export function sortItems(items: GroceryItem[], sort: Sort) {
  const aisle = (item: GroceryItem) =>
    CATEGORIES.findIndex(({ key }) => key === item.category);
  const status = (item: GroceryItem) => STATUS_ORDER.indexOf(statusOf(item));
  // The first figure that differs decides, then the name.
  const ranks: Record<Sort, (item: GroceryItem) => number[]> = {
    aisle: (item) => [aisle(item), status(item)],
    name: () => [],
    cost: (item) => [-costOf(item)],
    quantity: (item) => [
      item.ingredientId === null ? 0 : -(item.quantity ?? 0),
    ],
    status: (item) => [status(item), aisle(item)],
  };
  const rank = ranks[sort];
  return items.toSorted((a, b) => {
    const other = rank(b);
    return (
      rank(a)
        .map((n, i) => n - other[i]!)
        .find((difference) => difference !== 0) ??
      a.label.localeCompare(b.label, "fr")
    );
  });
}

/** The quantity after a click on + (1) or − (-1), on a round step. Null when it would reach zero. */
export function nextQuantity(
  quantity: number,
  unit: Unit | null,
  way: 1 | -1,
): number | null {
  const isWeight = unit === "g" || unit === "ml";
  const step = !isWeight ? 1 : quantity < 200 ? 10 : quantity < 1000 ? 50 : 100;
  const next =
    way === 1
      ? Math.floor(quantity / step + 1e-9) * step + step
      : Math.ceil(quantity / step - 1e-9) * step - step;
  return next > 0 ? next : null;
}
