import { expect, it } from "vitest";
import { compareFoods } from "./compare.ts";
import { food } from "./fixtures.ts";
import { closest, type PantryFood, pantryOf } from "./pantry.ts";

const price = { pricePackQty: 1000, pricePackUnit: "g" } as const;
const [oats, skyr, water] = pantryOf(
  [
    food({ priceCents: 250, ...price, portionG: 50, fibre100g: 10 }),
    food({
      id: 2,
      name: "Skyr",
      category: "dairy",
      kcal100g: 63,
      carbs100g: 4,
      protein100g: 11,
      fat100g: 0.2,
      priceCents: 420,
      ...price,
    }),
    food({
      id: 3,
      name: "Water",
      category: "others",
      kcal100g: 0,
      carbs100g: 0,
      protein100g: 0,
      fat100g: 0,
    }),
  ],
  [],
) as [PantryFood, PantryFood, PantryFood];
const row = (basis: Parameters<typeof compareFoods>[1], key: string) =>
  compareFoods([oats, skyr], basis).find((row) => row.key === key)!;

it("compares for 100 g, for the same kcal and for a portion", () => {
  expect(row("100g", "protein")).toMatchObject({ values: [13.5, 11], best: 0 });
  const forKcal = row("100kcal", "protein");
  expect(forKcal.values[1]).toBeCloseTo(17.46);
  expect(forKcal.best).toBe(1);
  expect(row("portion", "kcal").values).toEqual([185, 63]);
  expect(row("100g", "price")).toMatchObject({ values: [25, 42], best: 0 });
});

it("has no best without two different values", () => {
  expect(row("100g", "fibre")).toMatchObject({
    values: [10, null],
    best: null,
  });
  expect(row("100g", "used").best).toBeNull();
  const same = compareFoods([oats, oats], "100g");
  expect(same.every(({ best }) => best === null)).toBe(true);
  // Nothing to compare for the same kcal.
  expect(compareFoods([oats, water], "100kcal")[0]!.values[1]).toBeNull();
});

it("finds the closest foods by their macros, kcal and category", () => {
  const rice = pantryOf([food({ id: 4, name: "Rice", kcal100g: 350 })], [])[0]!;
  const all = [oats, skyr, water, rice];
  expect(closest(oats, all, 2)[0]).toBe(rice);
  expect(closest(oats, all, 9, [rice.id])).not.toContain(rice);
});
