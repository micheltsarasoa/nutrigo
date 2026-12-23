import { describe, expect, it } from "vitest";
import { diffOf } from "./diff.ts";
import { itemOf } from "./fixtures.ts";

describe("diffOf", () => {
  const oats = itemOf("Oats", { id: 1, purchasedAt: "2026-10-19" });
  const leek = itemOf("Leek", { id: 2 });
  const paper = itemOf("Paper", { id: 3, ingredientId: null, food: undefined });
  const eggs = itemOf("Eggs", { id: 4, purchasedAt: "2026-10-19" });

  it("sorts what an update adds, changes, keeps and removes", () => {
    const diff = diffOf(
      [oats, leek, paper, eggs],
      [
        { ...oats, quantity: 600, planQuantity: 600, estCostCents: 240 },
        paper,
        { ...eggs, noLongerInPlan: true },
        itemOf("Rice", { id: 0 }),
      ],
    );
    expect(diff.added.map((i) => i.label)).toEqual(["Rice"]);
    expect(diff.removed).toEqual([leek]);
    expect(diff.kept.map((i) => i.label)).toEqual(["Eggs"]);
    expect(diff.changed).toEqual([
      {
        item: expect.objectContaining({ label: "Oats" }),
        from: 100,
        to: 600,
        cost: 120,
      },
    ]);
  });
  it("leaves out a rounding difference", () => {
    const next = { ...oats, planQuantity: 100.01 };
    expect(diffOf([oats], [next]).changed).toEqual([]);
  });
});
