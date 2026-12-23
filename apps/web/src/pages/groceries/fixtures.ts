import type { ItemFood, ShoppingItem } from "@nutrigo/shared";

/** For the tests: a planned item, sold by packs of 500 g at 1,20 €. */
export const FOOD: ItemFood = {
  secondName: null,
  kcal100g: 50,
  defaultUnit: "g",
  gramsPerUnit: null,
  priceCents: 120,
  pricePackQty: 500,
  pricePackUnit: "g",
};
export const itemOf = (
  label: string,
  over: Partial<ShoppingItem> = {},
): ShoppingItem => ({
  id: 1,
  ingredientId: 1,
  label,
  category: "grains",
  quantity: 100,
  planQuantity: 100,
  unit: "g",
  estCostCents: 120,
  actualCostCents: null,
  purchasedAt: null,
  updatedAt: "",
  food: FOOD,
  ...over,
});
