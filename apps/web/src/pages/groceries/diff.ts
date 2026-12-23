import type { ShoppingItem } from "@nutrigo/shared";

/** What bringing the list up to date does to it. An added item has no number before that: 0. */
export function diffOf(items: ShoppingItem[], next: ShoppingItem[]) {
  const before = new Map(items.map((item) => [item.id, item]));
  const stays = new Set(next.map((item) => item.id));
  return {
    added: next.filter((item) => !before.has(item.id)),
    removed: items.filter((item) => !stays.has(item.id)),
    /** Bought, but the plan doesn't need it any more. */
    kept: next.filter((item) => item.noLongerInPlan),
    /** The plan's quantity, before and after. `cost` is the difference in cents. */
    changed: next.flatMap((item) => {
      const old = before.get(item.id);
      const from = old?.planQuantity;
      const to = item.planQuantity;
      if (from == null || to == null || Math.abs(from - to) <= 0.05) return [];
      const cost = (item.estCostCents ?? 0) - (old!.estCostCents ?? 0);
      return { item, from, to, cost };
    }),
  };
}
