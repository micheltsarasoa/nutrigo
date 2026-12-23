import type { ShoppingItem } from "@nutrigo/shared";
import type { MenuItem } from "../shared/MenuButton.tsx";
import type { HomeFood } from "./home.ts";
import { keyOf, ownChangeOf } from "./list.ts";
import type { Amounts } from "./use-amounts.ts";
import type { GroceryActions } from "./use-grocery-actions.ts";

/** What a row asks the page to do. */
export type RowHandlers = {
  actions: GroceryActions;
  /** Ticks, or unticks. A tick waits in place for the price paid. */
  onTick: (item: ShoppingItem) => void;
  onEdit: (item: ShoppingItem) => void;
  onPrice: (item: ShoppingItem) => void;
  /** Its food at home. Null when there is none, or for an item at home itself. */
  homeOf: (item: ShoppingItem) => HomeFood | null;
  /** Null when the list doesn't subtract the stock. */
  onInFull: ((food: HomeFood, isInFull: boolean) => void) | null;
};

/** Puts the cursor in the row's price. */
export const askPrice = (item: ShoppingItem) => {
  const id = `paid-${keyOf(item)}`;
  const field = document.getElementById(id) as HTMLInputElement | null;
  field?.focus();
  field?.select();
};

/** The menu at the end of a row. */
export function rowMenu(
  item: ShoppingItem,
  { actions, onTick, onEdit, onPrice, homeOf, onInFull }: RowHandlers,
  { money, signed }: Amounts,
): MenuItem[] {
  const atHome = item.atHome ?? false;
  const own = ownChangeOf(item);
  const packPrice = item.food?.priceCents;
  const common: MenuItem[] = [
    {
      label: item.purchasedAt ? "Back to pending" : "Mark purchased",
      icon: item.purchasedAt ? "undo" : "check",
      hint: "Space",
      disabled: atHome,
      run: () => onTick(item),
    },
    {
      label:
        item.actualCostCents === null
          ? "Enter the price paid"
          : "Change the price paid",
      icon: "euro",
      hint: "P",
      disabled: atHome,
      run: () => askPrice(item),
    },
  ];
  if (item.ingredientId === null)
    return [
      ...common,
      { label: "Edit…", icon: "edit", hint: "E", run: () => onEdit(item) },
      {
        label: "Duplicate",
        icon: "copy",
        run: () =>
          void actions.add({
            label: `${item.label} (copy)`,
            category: item.category,
            quantity: item.quantity,
            unit: item.unit,
            note: item.note,
            estCostCents: item.estCostCents,
          }),
      },
      {
        label: "Delete",
        icon: "trash",
        hint: "Del",
        danger: true,
        run: () => void actions.remove([item]),
      },
    ];
  const home = homeOf(item);
  const planned: MenuItem[] = [
    {
      label: atHome ? "I need to buy it" : "I have it at home",
      icon: "home",
      run: () => void actions.setHome([item], !atHome),
    },
    ...(home && onInFull
      ? [
          {
            label: home.isInFull
              ? "Subtract what I have"
              : "Buy the full amount",
            icon: "fridge",
            run: () => onInFull(home, !home.isInFull),
          } satisfies MenuItem,
        ]
      : []),
    {
      label: "Back to the plan’s quantity",
      icon: "undo",
      disabled: own === 0,
      hint: own ? `${signed(own)} ${item.unit}` : "",
      run: () => void actions.backToPlan(item),
    },
    {
      label: "Price per pack…",
      icon: "euro",
      hint: packPrice == null ? "none" : money(packPrice),
      run: () => onPrice(item),
    },
  ];
  if (item.meals?.length)
    planned.push({
      label: "Planned meals",
      icon: "plan",
      run: () =>
        document.getElementById(`meals-${keyOf(item)}-button`)?.click(),
    });
  if (item.noLongerInPlan)
    planned.push({
      label: "Remove from the list",
      icon: "trash",
      danger: true,
      run: () => void actions.remove([item]),
    });
  return [...common, ...planned];
}
