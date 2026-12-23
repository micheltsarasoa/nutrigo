import {
  addStock,
  FridgeWeek,
  type ShoppingItem,
  type ShoppingList,
  type StockItem,
  type StockRule,
} from "@nutrigo/shared";
import { useEffect, useRef, useState } from "react";
import { plural } from "../shared/plural.ts";
import { useApi } from "../shared/use-api.ts";
import { type HomeFood, homeOf } from "./home.ts";
import type { GroceryActions } from "./use-grocery-actions.ts";
import type { Groceries } from "./use-groceries.ts";

const FAILED = "Couldn’t save the change. Check the connection and try again.";
const NONE: StockRule = { subtracts: true, inFull: [] };

/** The Fridge, for the list of this week or a next one. Its changes need the network (ADR-0021). */
export function useStock(
  isoWeek: string,
  /** The Fridge says nothing of a past week. */
  isPast: boolean,
  list: ShoppingList | null,
  groceries: Groceries,
  say: GroceryActions["say"],
) {
  const url = `/api/fridge/${isoWeek}`;
  const fridge = useApi(isPast ? null : url, FridgeWeek);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const rule = list?.stock ?? NONE;

  // What was just saved can change the stock, and the network can be back.
  const isIdle = groceries.connection === "idle";
  const latest = useRef(fridge);
  latest.current = fridge;
  useEffect(() => {
    if (isIdle && (groceries.saves || latest.current.failed))
      latest.current.reload();
  }, [groceries.saves, isIdle]);

  async function setRule(next: StockRule, text: string) {
    const { subtracts, inFull } = rule;
    if (!(await groceries.put("stock", next))) return say(FAILED, "alert");
    say(text, "fridge", async () => {
      const isBack = await groceries.put("stock", { subtracts, inFull });
      say(isBack ? "Undone" : FAILED, isBack ? "undo" : "alert");
    });
  }

  return {
    week: fridge.data,
    home: fridge.data && homeOf(fridge.data, rule),
    isOnline: isIdle && groceries.pending === 0,
    saving,
    failure,
    clearFailure: () => setFailure(null),
    subtract: (subtracts: boolean) =>
      setRule(
        { subtracts, inFull: rule.inFull },
        subtracts
          ? "Your stock is subtracted from the list"
          : "The list shows the full amounts",
      ),
    buyInFull: ({ food: { id, name } }: HomeFood, isInFull: boolean) =>
      setRule(
        {
          subtracts: rule.subtracts,
          inFull: [
            ...rule.inFull.filter((other) => other !== id),
            ...(isInFull ? [id] : []),
          ],
        },
        `**${name}** · ${isInFull ? "full amount on the list" : "stock subtracted"}`,
      ),
    /** Takes the bought items off the list and adds `added` to the Fridge. False when it failed. */
    async putAway(bought: ShoppingItem[], added: StockItem[]) {
      setSaving(true);
      setFailure(null);
      const { inFull } = rule;
      const itemIds = bought.map(({ id }) => id);
      const ingredientIds = [
        ...new Set(added.map(({ ingredientId }) => ingredientId)),
      ];
      try {
        // The phone may have changed the stock since.
        const res = await fetch(url);
        if (!res.ok) throw new Error();
        const { stock } = FridgeWeek.parse(await res.json());
        const old = stock.filter((item) =>
          ingredientIds.includes(item.ingredientId),
        );
        const change = (stock: StockItem[]) =>
          ingredientIds.length ? { ingredientIds, stock } : null;
        const isSaved = await groceries.put("shop", {
          itemIds,
          isPutAway: true,
          change: change(added.reduce(addStock, old)),
          // What was bought in full is done: the next list subtracts it again.
          inFull: inFull.filter(
            (id) => !bought.some(({ ingredientId }) => ingredientId === id),
          ),
        });
        if (!isSaved) throw new Error();
        say(`${plural(added.length, "food")} put away`, "fridge", async () => {
          const isBack = await groceries.put("shop", {
            itemIds,
            isPutAway: false,
            change: change(old),
            inFull,
          });
          say(isBack ? "Undone" : FAILED, isBack ? "undo" : "alert");
        });
        return true;
      } catch {
        setFailure(FAILED);
        return false;
      } finally {
        setSaving(false);
      }
    },
  };
}
