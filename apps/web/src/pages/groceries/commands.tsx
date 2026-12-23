import type { Ingredient, ShoppingItem } from "@nutrigo/shared";
import type { Command } from "../../shell/palette-commands.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import { PaletteIcon } from "../../shell/PaletteIcon.tsx";
import ui from "../../shell/ui.module.css";
import { type Action, actionCommands } from "../shared/food-commands.tsx";
import { Marked } from "../shared/Marked.tsx";
import { categoryInfo } from "../shared/categories.ts";
import { filterItems, keyOf, statusOf } from "./list.ts";
import { guessCategory } from "./match.ts";
import { STATUS } from "./status.ts";
import type { Amounts } from "./use-amounts.ts";

type Context = {
  /** Null without a list. */
  items: ShoppingItem[] | null;
  foods: Ingredient[];
  text: Amounts;
  /** Adds one piece of it, without a dialog. */
  onQuickAdd: (label: string) => void;
  onShow: (item: ShoppingItem) => void;
  actions: Action[];
};

/** What Groceries adds to the command palette: add the text, find an item, then the actions. */
export function groceryCommands(
  query: string,
  { items, foods, text, onQuickAdd, onShow, actions }: Context,
): Command[] {
  const typed = query.trim();
  const term = fold(typed);
  const doable = actionCommands(actions, term);
  if (!term || !items) return doable;
  const label = typed[0]!.toUpperCase() + typed.slice(1);
  const isListed = items.some((item) => fold(item.label) === term);
  const add: Command = {
    id: "quick-add",
    group: "Quick add",
    mark: <PaletteIcon name="add" />,
    label: `Add “${typed}” to the list`,
    detail: `1 piece · ${categoryInfo(guessCategory(typed, foods)).name} · edit it later from its row`,
    end: <kbd className={ui.kbd}>Enter</kbd>,
    quick: true,
    run: () => onQuickAdd(label),
  };
  const filters = { query: typed, category: null, hideDone: false };
  const found = filterItems(items, filters)
    .slice(0, 7)
    .map((item): Command => {
      const { quantity, unit, estCostCents: cents } = item;
      return {
        id: keyOf(item),
        group: "On the list",
        mark: <FoodThumb category={item.category} size="sm" />,
        label: <Marked text={item.label} word={term.split(" ")[0]!} />,
        detail: [
          quantity !== null && text.quantity(quantity, unit),
          cents === null ? "no price" : `~${text.money(cents)}`,
          STATUS[statusOf(item)].label,
          categoryInfo(item.category).name,
        ]
          .filter(Boolean)
          .join(" · "),
        run: () => onShow(item),
      };
    });
  return [...(isListed ? [] : [add]), ...found, ...doable];
}
