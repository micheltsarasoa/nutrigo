import type { SpendWeek } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import { axisTop, costPer1000Kcal, gapOf, spent } from "./spending.ts";

const WEEK: SpendWeek = {
  isoWeek: "2026-W43",
  estimate: 10_000,
  paid: 6300,
  unpaid: 3700,
  estimateOfPaid: 6000,
  kcal: 8000,
  protein: 500,
  byCategory: {
    veggies: 0,
    fruits: 0,
    grains: 0,
    protein: 0,
    dairy: 0,
    others: 0,
  },
  inProgress: true,
};

describe("spending", () => {
  it("counts what is paid, and the estimate of the rest", () => {
    expect(spent(WEEK)).toBe(10_000);
    expect(costPer1000Kcal(WEEK)).toBe(1250);
  });
  it("compares what was paid with the estimate of the same items", () => {
    expect(gapOf(WEEK)).toBeCloseTo(0.05);
  });
  it.each([
    [0, 0],
    [430, 500],
    [18_000, 20_000],
    [31_000, 40_000],
  ])("ends the axis above %s at %s", (highest, top) => {
    expect(axisTop(highest)).toBe(top);
  });
});
