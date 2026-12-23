import {
  type Category,
  grams,
  type ItemUnit,
  packsFor,
  type ShoppingItem,
  type Unit,
} from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";
import { CATEGORIES, categoryInfo } from "../shared/categories.ts";

/** Null for the owner's own items: they have no ingredient. */
function weightOf({ food, quantity, unit }: ShoppingItem) {
  if (!food || quantity === null) return null;
  if (unit === "piece" && !food.gramsPerUnit) return null;
  return grams(quantity, unit as Unit, food);
}

export function kcalOf(item: ShoppingItem) {
  const weight = weightOf(item);
  return weight === null ? null : (weight * item.food!.kcal100g) / 100;
}

/** The packs to buy, and the share of them the plan doesn't use (0 to 1). */
export function packsOf({ food, quantity, unit }: ShoppingItem) {
  if (!food || quantity === null) return null;
  const packs = packsFor(quantity, unit as Unit, food);
  return (
    packs && {
      ...packs,
      quantity: food.pricePackQty!,
      unit: food.pricePackUnit!,
    }
  );
}

/** About how many pieces the grams are. */
export function piecesOf({ food, quantity, unit }: ShoppingItem) {
  if (food?.defaultUnit !== "piece" || !food.gramsPerUnit) return null;
  if (unit !== "g" || quantity === null) return null;
  return Math.max(1, Math.round(quantity / food.gramsPerUnit));
}

/** What the owner added to the plan's quantity, or took off (negative). */
export const ownChangeOf = ({ quantity, planQuantity }: ShoppingItem) =>
  quantity === null || planQuantity == null
    ? 0
    : Math.round((quantity - planQuantity) * 10) / 10;

/** Stays the same when an item of your own gets its number from the server. */
export const keyOf = (item: ShoppingItem) => item.clientId ?? String(item.id);

export type Status = "pending" | "bought" | "home";
export const statusOf = (item: ShoppingItem): Status =>
  item.atHome ? "home" : item.purchasedAt ? "bought" : "pending";

/** In cents: what was paid, or the estimate. */
export const costOf = (item: ShoppingItem) =>
  item.actualCostCents ?? item.estCostCents ?? 0;

const costBefore = (item: ShoppingItem) =>
  item.estCostCents ?? item.actualCostCents ?? 0;

/** Money is in cents. What is at home counts only in `count`, `atHome` and `kcal`. */
export function totalsOf(items: ShoppingItem[]) {
  const toBuy = items.filter((item) => !item.atHome);
  const bought = toBuy.filter((item) => item.purchasedAt);
  const priced = bought.filter((item) => item.actualCostCents !== null);
  const estimate = (some: ShoppingItem[]) =>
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
    // Without an estimate, it can't be over or under it.
    estimateOfPaid: sum(priced, costBefore),
    kcal: sum(items, (item) => kcalOf(item) ?? 0),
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
  items: ShoppingItem[],
  { query, category, hideDone }: Filters,
) =>
  items.filter((item) => {
    const text = fold(
      [
        item.label,
        item.food?.secondName,
        item.note,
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

export function sortItems(items: ShoppingItem[], sort: Sort) {
  const aisle = (item: ShoppingItem) =>
    CATEGORIES.findIndex(({ key }) => key === item.category);
  const status = (item: ShoppingItem) => STATUS_ORDER.indexOf(statusOf(item));
  // The first figure that differs decides, then the name.
  const ranks: Record<Sort, (item: ShoppingItem) => number[]> = {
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
  unit: ItemUnit | null,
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
