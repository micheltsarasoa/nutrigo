import type {
  Ingredient,
  ItemPatch,
  ShoppingItem,
  ShoppingItemInput,
} from "@nutrigo/shared";
import { useRef } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { plural } from "../shared/plural.ts";
import { useToasts } from "../shared/use-toasts.ts";
import { nextQuantity, packsOf, totalsOf } from "./list.ts";
import { useAmounts } from "./use-amounts.ts";
import type { Change, Groceries } from "./use-groceries.ts";

export type PackPrice = { priceCents: number; pricePackQty: number };

/** What puts an item back as it is now. */
const undoOf = (item: ShoppingItem): ItemPatch => ({
  purchased: item.purchasedAt !== null,
  actualCostCents: item.actualCostCents,
  atHome: item.atHome ?? false,
  removed: false,
  ...(item.quantity !== null && { quantity: item.quantity }),
  ...(item.ingredientId === null && {
    label: item.label,
    category: item.category,
    note: item.note ?? null,
    estCostCents: item.estCostCents,
    ...(item.unit && { unit: item.unit }),
  }),
});

/** "**Skyr** is", "**3 items** are" */
const named = (items: ShoppingItem[]) =>
  items.length === 1 ? `**${items[0]!.label}**` : `**${items.length} items**`;

/** Everything the page can do to the list. Each action ends with a message and its Undo. */
export function useGroceryActions(
  groceries: Groceries,
  items: ShoppingItem[],
  /** The item an action creates or changes, to point at it. */
  onTouched: (key: string) => void,
) {
  const { money, signedMoney, quantity } = useAmounts();
  const { say, toasts, closeToast } = useToasts();
  const latest = useRef(items);
  latest.current = items;

  async function save(changes: Change[], text: string, icon: IconName) {
    const back = changes.map(({ item }) => ({ item, patch: undoOf(item) }));
    if (!changes.length || !(await groceries.change(changes))) return;
    say(text, icon, async () => {
      if (await groceries.change(back)) say("Undone", "undo");
    });
  }
  const all = (some: ShoppingItem[], patch: ItemPatch) =>
    some.map((item) => ({ item, patch }));

  const PENDING: ItemPatch = {
    purchased: false,
    actualCostCents: null,
    atHome: false,
  };

  const actions = {
    tick(item: ShoppingItem) {
      const { bought, toBuy } = totalsOf(items);
      if (item.purchasedAt)
        return save(
          all([item], PENDING),
          `**${item.label}** back to pending`,
          "undo",
        );
      return save(
        all([item], { purchased: true }),
        `**${item.label}** in the basket · ${bought + 1} of ${toBuy}`,
        "groceries",
      );
    },
    tickMany(some: ShoppingItem[]) {
      const left = some.filter((item) => !item.atHome && !item.purchasedAt);
      return save(
        all(left, { purchased: true }),
        `**${plural(left.length, "item")}** marked purchased`,
        "groceries",
      );
    },
    backToPending(some: ShoppingItem[]) {
      const done = some.filter((item) => item.atHome || item.purchasedAt);
      return save(
        all(done, PENDING),
        `**${plural(done.length, "item")}** back to pending`,
        "undo",
      );
    },
    setHome(some: ShoppingItem[], atHome: boolean) {
      const planned = some.filter((item) => item.ingredientId !== null);
      const are = planned.length === 1 ? "is" : "are";
      return save(
        all(planned, { atHome }),
        atHome
          ? `${named(planned)} ${are} at home · not counted in the estimate`
          : `${named(planned)} back on the list`,
        "home",
      );
    },
    /** The price paid. It also ticks the item. */
    pay(item: ShoppingItem, cents: number | null) {
      const estimate = item.estCostCents;
      const gap = estimate === null || cents === null ? 0 : cents - estimate;
      const compared = gap
        ? ` · ${money(Math.abs(gap))} ${gap > 0 ? "over" : "under"} the estimate`
        : "";
      return save(
        all([item], {
          actualCostCents: cents,
          ...(cents !== null && { purchased: true }),
        }),
        cents === null
          ? `Price cleared for **${item.label}**`
          : `Paid **${money(cents)}** for ${item.label}${compared}`,
        "euro",
      );
    },
    /** One step more or less. A message only when it changes the packs to buy. */
    async step(item: ShoppingItem, way: 1 | -1) {
      const next = nextQuantity(item.quantity ?? 0, item.unit, way);
      if (!next) return;
      const before = packsOf(item)?.count;
      const after = packsOf({ ...item, quantity: next })?.count;
      const changes = all([item], { quantity: next });
      if (!before || !after || before === after)
        return void groceries.change(changes);
      const cost = (after - before) * item.food!.priceCents!;
      await save(
        changes,
        `**${item.label}**: now ${plural(after, "pack")} · ${signedMoney(cost)}`,
        "scale",
      );
    },
    setQuantity(
      item: ShoppingItem,
      next: number,
      text: string,
      icon: IconName,
    ) {
      return save(all([item], { quantity: next }), text, icon);
    },
    backToPlan: (item: ShoppingItem) =>
      actions.setQuantity(
        item,
        item.planQuantity!,
        `**${item.label}** back to ${quantity(item.planQuantity!, item.unit)}`,
        "undo",
      ),
    trim: (item: ShoppingItem, next: number) =>
      actions.setQuantity(
        item,
        next,
        `**${item.label}** trimmed to ${quantity(next, item.unit)} · saves ${money(item.food!.priceCents!)}`,
        "scissors",
      ),
    remove: (some: ShoppingItem[]) =>
      save(all(some, { removed: true }), `Deleted ${named(some)}`, "trash"),
    edit: (item: ShoppingItem, patch: ItemPatch) =>
      save([{ item, patch }], `Saved **${patch.label ?? item.label}**`, "edit"),
    /** The owner's price for an item of their own. */
    priceOwn: (item: ShoppingItem, cents: number) =>
      save(
        all([item], { estCostCents: cents }),
        `**${item.label}** now counts in the estimate: ${money(cents)}`,
        "euro",
      ),
    async add(input: ShoppingItemInput) {
      const clientId = await groceries.add(input);
      if (!clientId) return;
      onTouched(clientId);
      say(`Added **${input.label}** to the list`, "add", () => {
        // The server may have given it another id since.
        const item = latest.current.find((i) => i.clientId === clientId);
        if (item) void groceries.change(all([item], { removed: true }));
      });
    },
    /** The price of a pack, for every list and recipe. It needs the network. */
    async pricePack(food: Ingredient, price: PackPrice) {
      const { priceCents, pricePackQty, pricePackUnit } = food;
      const send = async (body: object) => {
        const res = await fetch(`/api/ingredients/${food.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }).catch(() => null);
        if (res?.ok) await groceries.refresh();
        return res?.ok ?? false;
      };
      const unit = pricePackUnit ?? food.defaultUnit;
      if (!(await send({ ...price, pricePackUnit: unit }))) return false;
      say(
        `Price saved for **${food.name}**: ${money(price.priceCents)} per pack · estimates updated`,
        "euro",
        async () => {
          if (await send({ priceCents, pricePackQty, pricePackUnit }))
            say("Undone", "undo");
        },
      );
      return true;
    },
  };
  return { ...actions, say, toasts, closeToast };
}
export type GroceryActions = ReturnType<typeof useGroceryActions>;
