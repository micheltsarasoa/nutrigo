import { MealType, type Unit } from "./recipes.ts";
import {
  estimateCost,
  type BuiltItem,
  type PricedIngredient,
} from "./shopping.ts";
import type { ChangedMeal, ItemPatch, ItemUnit } from "./shopping-schema.ts";

// SPEC-005 §7. Items are matched on (ingredientId, unit); manual items have no ingredientId.
export type ListItem = Omit<BuiltItem, "ingredientId" | "quantity" | "unit"> & {
  id?: number;
  ingredientId: number | null;
  quantity: number | null; // manual items may have none
  unit: ItemUnit | null;
  planQuantity?: number | null;
  note?: string | null;
  estCostCents: number | null;
  actualCostCents: number | null;
  purchasedAt: string | null;
  updatedAt: string;
  noLongerInPlan?: boolean;
  atHome?: boolean;
  removed?: boolean;
};
export type FreshItem = Pick<
  ListItem,
  | "ingredientId"
  | "label"
  | "category"
  | "quantity"
  | "unit"
  | "estCostCents"
  | "atHome"
>;

const same = (
  a: { ingredientId: number | null; unit: string | null },
  b: typeof a,
) => a.ingredientId === b.ingredientId && a.unit === b.unit;

/** What the owner changed stays on top of the plan's new quantity (D1), unless nothing would be left. */
function withOwnChange(item: ListItem, planned: number | null) {
  if (planned === null || item.quantity === null) return planned;
  const quantity =
    planned + item.quantity - (item.planQuantity ?? item.quantity);
  return quantity > 0 ? quantity : planned;
}

/**
 * AC-5: planned quantities update; ticks, actual prices and manual items stay.
 * `estimate` prices a quantity the owner changed.
 */
export function regenerate(
  old: ListItem[],
  fresh: FreshItem[],
  estimate: (item: FreshItem) => number | null = (item) => item.estCostCents,
): ListItem[] {
  const kept = old.flatMap((o) => {
    if (o.ingredientId === null) return [o];
    const f = fresh.find((x) => same(x, o));
    if (f) {
      const quantity = withOwnChange(o, f.quantity);
      return [
        {
          ...o,
          quantity,
          planQuantity: f.quantity,
          estCostCents: estimate({ ...f, quantity }),
          noLongerInPlan: false,
        },
      ];
    }
    return o.purchasedAt || o.actualCostCents !== null
      ? [{ ...o, noLongerInPlan: true }]
      : [];
  });
  const added = fresh
    .filter((f) => !old.some((o) => same(o, f)))
    .map((f) => ({
      ...f,
      planQuantity: f.quantity,
      actualCostCents: null,
      purchasedAt: null,
      updatedAt: new Date().toISOString(),
    }));
  return [...kept, ...added];
}

/** AC-8: last-write-wins per item; a tie keeps the stored one. */
export const resolveConflict = (stored: ListItem, incoming: ListItem) =>
  Date.parse(incoming.updatedAt) > Date.parse(stored.updatedAt)
    ? incoming
    : stored;

/** `food` recalculates the estimate with the new quantity; without it (a past week) the estimate stays. */
export function patchShoppingItem<Item extends ListItem>(
  stored: Item,
  patch: ItemPatch,
  updatedAt: string,
  food?: PricedIngredient,
): Item {
  const { purchased, actualCostCents, quantity, atHome, removed, ...own } =
    patch;
  const next = {
    ...stored,
    ...(stored.ingredientId === null && own),
    quantity: quantity ?? stored.quantity,
    removed: removed ?? stored.removed,
    atHome: atHome ?? (purchased ? false : stored.atHome),
    updatedAt,
  };
  if (food && quantity !== undefined)
    next.estCostCents = estimateCost(quantity, stored.unit as Unit, food);
  if (next.atHome) return { ...next, actualCostCents: null, purchasedAt: null };
  if (actualCostCents !== undefined) next.actualCostCents = actualCostCents;
  if (purchased !== undefined) next.purchasedAt = purchased ? updatedAt : null;
  return next;
}

type NamedMeal = Pick<ChangedMeal, "date" | "slot"> & { name: string };

/** The meals of the plan that don't have the same dishes any more, in the order of the week (D4). */
export function changedMeals(
  before: NamedMeal[],
  after: NamedMeal[],
): ChangedMeal[] {
  const key = (m: NamedMeal) => `${m.date} ${MealType.options.indexOf(m.slot)}`;
  const names = (meals: NamedMeal[], at: string) =>
    meals.flatMap((m) => (key(m) === at ? m.name : [])).sort();
  const all = new Map([...before, ...after].map((m) => [key(m), m]));
  return [...all]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([at, { date, slot }]) => ({
      date,
      slot,
      before: names(before, at),
      after: names(after, at),
    }))
    .filter((meal) => meal.before.join("|") !== meal.after.join("|"));
}
