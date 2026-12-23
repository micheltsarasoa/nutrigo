import type { StockChange, StockItem } from "@nutrigo/shared";

/** All there is now of one food. Nothing: it is finished. */
export async function saveStock(ingredientId: number, stock: StockItem[]) {
  const res = await fetch("/api/fridge/stock", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ingredientIds: [ingredientId],
      stock,
    } satisfies StockChange),
  });
  if (!res.ok) throw new Error();
}
