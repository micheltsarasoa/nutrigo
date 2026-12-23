import { expect, it } from "vitest";
import { itemOf } from "./fixtures.ts";
import { listText } from "./list-text.ts";

const text = {
  money: (cents: number) => `${cents} c`,
  quantity: (n: number, unit: string | null) => `${n} ${unit}`,
};
const ITEMS = [
  itemOf("Pain", { purchasedAt: "2026-10-19", actualCostCents: 130 }),
  itemOf("Avoine"),
  itemOf("Poireau", {
    category: "veggies",
    estCostCents: null,
    food: undefined,
  }),
  itemOf("Huile", { category: "others", atHome: true }),
];

it("writes what is left to buy, by aisle", () => {
  expect(listText(ITEMS, "left", "Week 43", text)).toBe(
    [
      "NutriGo · Week 43 · still to buy",
      "",
      "Vegetables",
      "☐ Poireau · 100 g",
      "",
      "Bakery & grains",
      "☐ Avoine · 100 g (1 pack of 500 g) · ~120 c",
      "",
      "2 items · ~120 c",
    ].join("\n"),
  );
});
it("writes the whole list with the prices, or the names only", () => {
  const all = listText(ITEMS, "all", "Week 43", text);
  expect(all).toContain("☑ Pain · 100 g (1 pack of 500 g) · 130 c");
  expect(all).toContain(
    "3 items · estimate ~240 c (excludes 1 unpriced) · paid 130 c",
  );
  expect(all).not.toContain("Huile");
  expect(listText(ITEMS, "names", "Week 43", text)).toContain(
    "☐ Avoine · 100 g (1 pack of 500 g)\n",
  );
});
