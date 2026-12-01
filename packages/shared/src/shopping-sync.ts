import type { Unit } from "./recipes.ts";
import type { BuiltItem } from "./shopping.ts";
import type { ItemPatchBatch } from "./shopping-schema.ts";

// SPEC-005 §7. Items are matched on (ingredientId, unit); manual items have no ingredientId.
export type ListItem = Omit<BuiltItem, "ingredientId" | "quantity" | "unit"> & {
  id?: number;
  ingredientId: number | null;
  quantity: number | null; // manual items may have none
  unit: Unit | null;
  estCostCents: number | null;
  actualCostCents: number | null;
  purchasedAt: string | null;
  updatedAt: string;
  noLongerInPlan?: boolean;
  atHome?: boolean;
};
export type FreshItem = Pick<
  ListItem,
  "ingredientId" | "label" | "category" | "quantity" | "unit" | "estCostCents"
>;

const same = (
  a: { ingredientId: number | null; unit: string | null },
  b: typeof a,
) => a.ingredientId === b.ingredientId && a.unit === b.unit;

/** AC-5: planned quantities update; ticks, actual prices and manual items stay. */
export function regenerate(old: ListItem[], fresh: FreshItem[]): ListItem[] {
  const kept = old.flatMap((o) => {
    if (o.ingredientId === null) return [o];
    const f = fresh.find((x) => same(x, o));
    if (f)
      return [
        {
          ...o,
          quantity: f.quantity,
          estCostCents: f.estCostCents,
          noLongerInPlan: false,
        },
      ];
    return o.purchasedAt || o.actualCostCents !== null
      ? [{ ...o, noLongerInPlan: true }]
      : [];
  });
  const added = fresh
    .filter((f) => !old.some((o) => same(o, f)))
    .map((f) => ({
      ...f,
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

export function patchShoppingItem<Item extends ListItem>(
  stored: Item,
  patch: ItemPatchBatch[number]["patch"],
  updatedAt: string,
): Item {
  const atHome = patch.atHome ?? (patch.purchased ? false : stored.atHome);
  return {
    ...stored,
    atHome,
    quantity: patch.quantity ?? stored.quantity,
    actualCostCents: atHome
      ? null
      : patch.actualCostCents === undefined
        ? stored.actualCostCents
        : patch.actualCostCents,
    purchasedAt: atHome
      ? null
      : patch.purchased === undefined
        ? stored.purchasedAt
        : patch.purchased
          ? updatedAt
          : null,
    updatedAt,
  };
}
