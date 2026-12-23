import type { ShoppingItem } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import { adviceFor } from "./advice.ts";

const item = (over: Partial<ShoppingItem>): ShoppingItem => ({
  id: 1,
  ingredientId: 1,
  label: "Myrtilles",
  category: "fruits",
  quantity: 280,
  unit: "g",
  estCostCents: 698,
  actualCostCents: null,
  purchasedAt: null,
  updatedAt: "",
  food: {
    secondName: null,
    kcal100g: 57,
    defaultUnit: "g",
    gramsPerUnit: null,
    priceCents: 349,
    pricePackQty: 250,
    pricePackUnit: "g",
  },
  ...over,
});
const text = {
  money: (cents: number) => `${cents} c`,
  quantity: (n: number, unit: string | null) => `${n} ${unit}`,
  signedPercent: (n: number) => `${n * 100} %`,
};
const advise = (items: ShoppingItem[], isPast = false) =>
  adviceFor(items, isPast, text);

describe("adviceFor", () => {
  it("trims the item just over a whole pack", () => {
    const berries = item({});
    expect(advise([berries])).toEqual({
      text: "**Pack trim saves 349 c.** Myrtilles needs 280 g, only 30 g over one pack. Buy 250 g and use a little less.",
      label: "Trim to 250 g",
      action: { kind: "trim", item: berries, quantity: 250 },
    });
  });
  it("leaves alone what is far over a pack, bought, or at home", () => {
    for (const over of [
      { quantity: 400 },
      { purchasedAt: "2026-10-19" },
      { atHome: true },
    ])
      expect(advise([item(over)]).action.kind).not.toBe("trim");
  });
  it("then asks for a missing price", () => {
    const paper = item({
      label: "Paper",
      ingredientId: null,
      food: undefined,
      estCostCents: null,
    });
    expect(advise([paper])).toMatchObject({
      text: "**1 item** has no price, so the estimate leaves it out. Add one now: Paper.",
      action: { kind: "price", item: paper },
    });
  });
  it("then shows the pack that is mostly left over", () => {
    const some = item({ quantity: 10, estCostCents: 349 });
    expect(advise([some])).toMatchObject({
      text: "**Myrtilles**: you pay for 1 pack of 250 g and you only need 10 g more. Plan another meal with it.",
      action: { kind: "show", item: some },
    });
  });
  it("sums up a finished basket, and a past week", () => {
    const bought = item({ purchasedAt: "2026-10-19", actualCostCents: 700 });
    expect(advise([bought])).toMatchObject({
      text: expect.stringContaining("**Basket complete.** 700 c paid"),
      action: { kind: "insights" },
    });
    expect(advise([item({})], true).action.kind).toBe("insights");
  });
  it("sends to the plan when there is nothing to buy", () => {
    expect(advise([])).toMatchObject({
      text: "Plan more meals or add items by hand.",
      action: { kind: "plan" },
    });
  });
});
