import { grams, type ShoppingItem, type Unit } from "@nutrigo/shared";
import { plural } from "../shared/plural.ts";
import { packsOf, statusOf, totalsOf } from "./list.ts";
import { gapOf } from "./spending.ts";
import type { Amounts } from "./use-amounts.ts";

export type Advice = {
  /** `**bold**` */
  text: string;
  /** Of the button. */
  label: string;
  action:
    | { kind: "trim"; item: ShoppingItem; quantity: number }
    | { kind: "price" | "show"; item: ShoppingItem }
    | { kind: "insights" }
    | { kind: "plan" };
};

/** Just over a whole pack: one pack less would nearly do. */
const MOST_OVER = 0.15;
/** In cents: what is left over in the packs is worth a word. */
const LEAST_WASTE = 300;

/** The one thing to do about this list, the most useful first. */
export function adviceFor(
  items: ShoppingItem[],
  isPast: boolean,
  text: Pick<Amounts, "money" | "quantity" | "signedPercent">,
): Advice {
  const { money, quantity, signedPercent } = text;
  const totals = totalsOf(items);
  const gap = totals.estimateOfPaid ? gapOf(totals) : 0;
  const insights = {
    label: "See insights",
    action: { kind: "insights" },
  } as const;
  if (!totals.toBuy)
    return {
      text: "Plan more meals or add items by hand.",
      label: "View meal plan",
      action: { kind: "plan" },
    };
  if (totals.isDone)
    return {
      text: `**Basket complete.** ${money(totals.paid)} paid against ~${money(totals.estimate)} estimated: ${signedPercent(gap)}.`,
      ...insights,
    };
  if (!isPast) {
    const [trim] = trimsOf(items);
    if (trim) {
      const { item, fit, over, packs, saves } = trim;
      const target = quantity(fit, item.unit);
      return {
        text: `**Pack trim saves ${money(saves)}.** ${item.label} needs ${quantity(item.quantity!, item.unit)}, only ${quantity(over, item.unit)} over ${packs === 1 ? "one pack" : "whole packs"}. Buy ${target} and use a little less.`,
        label: `Trim to ${target}`,
        action: { kind: "trim", item, quantity: fit },
      };
    }
    const unpriced = items.find((i) => !i.atHome && i.estCostCents === null);
    if (unpriced) {
      const one = totals.unpriced === 1;
      return {
        text: `**${plural(totals.unpriced, "item")}** ${one ? "has" : "have"} no price, so the estimate leaves ${one ? "it" : "them"} out. Add one now: ${unpriced.label}.`,
        label: "Add a price",
        action: { kind: "price", item: unpriced },
      };
    }
    const waste = (item: ShoppingItem) =>
      (packsOf(item)?.unused ?? 0) * (item.estCostCents ?? 0);
    const [wasted] = items
      .filter((item) => !item.atHome && waste(item) > LEAST_WASTE)
      .toSorted((a, b) => waste(b) - waste(a));
    if (wasted) {
      const packs = packsOf(wasted)!;
      return {
        text: `**${wasted.label}**: you pay for ${plural(packs.count, "pack")} of ${quantity(packs.quantity, packs.unit)} and you only need ${quantity(wasted.quantity!, wasted.unit)} more. Plan another meal with it.`,
        label: "Show it",
        action: { kind: "show", item: wasted },
      };
    }
  }
  return {
    text: totals.estimateOfPaid
      ? `Estimates ran ${signedPercent(gap)} against what you paid.`
      : "No price paid on this list, so nothing to compare with the estimate.",
    ...insights,
  };
}

/** What could be bought with one pack less, the biggest saving first. */
function trimsOf(items: ShoppingItem[]) {
  return items
    .flatMap((item) => {
      const packs = packsOf(item);
      if (statusOf(item) !== "pending" || !packs || packs.count < 2) return [];
      const inItemUnit =
        grams(1, packs.unit, item.food!) /
        grams(1, item.unit as Unit, item.food!);
      const fit = (packs.count - 1) * packs.quantity * inItemUnit;
      const over = item.quantity! - fit;
      if (over > item.quantity! * MOST_OVER) return [];
      const saves = item.food!.priceCents!;
      return { item, fit, over, packs: packs.count - 1, saves };
    })
    .toSorted((a, b) => b.saves - a.saves);
}
