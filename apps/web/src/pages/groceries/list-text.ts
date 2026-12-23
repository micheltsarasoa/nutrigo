import type { ShoppingItem } from "@nutrigo/shared";
import { plural } from "../shared/plural.ts";
import { CATEGORIES } from "../shared/categories.ts";
import { packsOf, sortItems, totalsOf } from "./list.ts";
import type { Amounts } from "./use-amounts.ts";

export type TextKind = "left" | "all" | "names";
type Text = Pick<Amounts, "money" | "quantity">;

/** "2 packs of 500 g" */
export function packText(
  item: ShoppingItem,
  { quantity }: Pick<Text, "quantity">,
) {
  const packs = packsOf(item);
  return (
    packs &&
    `${plural(packs.count, "pack")} of ${quantity(packs.quantity, packs.unit)}`
  );
}

/** The list to paste in a message, by aisle, without what is at home. */
export function listText(
  items: ShoppingItem[],
  kind: TextKind,
  title: string,
  text: Text,
) {
  const { money, quantity } = text;
  const listed = sortItems(items, "name").filter(
    (item) => !item.atHome && (kind !== "left" || !item.purchasedAt),
  );
  const price = ({ actualCostCents, estCostCents }: ShoppingItem) =>
    actualCostCents !== null
      ? money(actualCostCents)
      : estCostCents !== null && `~${money(estCostCents)}`;
  const line = (item: ShoppingItem) => {
    const packs = packText(item, text);
    const amount = item.quantity !== null && quantity(item.quantity, item.unit);
    return [
      `${item.purchasedAt ? "☑" : "☐"} ${item.label}`,
      [amount, packs && `(${packs})`].filter(Boolean).join(" "),
      kind !== "names" && price(item),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  const aisles = CATEGORIES.flatMap(({ key, short }) => {
    const inside = listed.filter((item) => item.category === key);
    return inside.length ? [short, ...inside.map(line), ""] : [];
  });
  const { estimate, unpriced, left, paid } = totalsOf(items);
  const count = plural(listed.length, "item");
  const excludes = unpriced ? ` (excludes ${unpriced} unpriced)` : "";
  return [
    `NutriGo · ${title}${kind === "left" ? " · still to buy" : ""}`,
    "",
    ...aisles,
    kind === "left"
      ? `${count} · ~${money(left)}`
      : `${count} · estimate ~${money(estimate)}${excludes} · paid ${money(paid)}`,
  ].join("\n");
}
