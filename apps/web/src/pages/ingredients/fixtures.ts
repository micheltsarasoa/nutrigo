import type { Ingredient } from "@nutrigo/shared";

/** Oats, unless said otherwise. */
export const food = (over: Partial<Ingredient> = {}): Ingredient => ({
  id: 1,
  name: "Oats",
  category: "grains",
  kcal100g: 370,
  carbs100g: 59,
  protein100g: 13.5,
  fat100g: 7,
  defaultUnit: "g",
  source: "manual",
  updatedAt: "2026-10-01T00:00:00.000Z",
  ...over,
});
