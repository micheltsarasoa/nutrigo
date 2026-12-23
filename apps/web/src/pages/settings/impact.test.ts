import { describe, expect, it } from "vitest";
import { coverageLevel, impactText, statsOf, statusOf } from "./impact.ts";

const day = (kcal: number, protein = 160) => ({
  kcal,
  carbs: 240,
  protein,
  fat: 75,
});
const TARGETS = { kcal: 2000, carbs: 240, protein: 160, fat: 75 };
const WEEK = [1700, 1810, 2000, 2000, 2190, 2300, 2000].map((kcal) =>
  day(kcal, 80),
);

it("counts the days within 10% of the target", () => {
  expect([1799, 1800, 2200, 2201].map((kcal) => statusOf(kcal, 2000))).toEqual([
    "under",
    "ok",
    "ok",
    "over",
  ]);
  expect(statsOf(WEEK, TARGETS)).toMatchObject({
    ok: 5,
    over: 1,
    under: 1,
    coverage: { kcal: 1, protein: 0.5 },
  });
});

it("has no figures without complete targets", () => {
  expect(statsOf(WEEK, { ...TARGETS, fat: NaN })).toBeNull();
});

it("gives each share one of five levels", () => {
  expect([0.74, 0.75, 0.9, 1.1, 1.11, 1.25, NaN].map(coverageLevel)).toEqual([
    "lo2",
    "lo",
    "ok",
    "ok",
    "hi",
    "hi2",
    "",
  ]);
});

describe("the sentence", () => {
  const gap = "protein lands at **50%** of 160 g on an average day";
  const text = (kcal: number) =>
    impactText(WEEK, { ...TARGETS, kcal }, TARGETS, "draft", 43, String);

  it("says how the week fits, and the biggest gap", () => {
    expect(text(2000)).toBe(
      `Week 43 lands on target **5 of 7 days**. The biggest gap: ${gap}.`,
    );
  });
  it("compares the draft with the saved targets", () => {
    expect(text(2060)).toBe(
      `The draft fits this week less: **4 of 7 days** on target (was 5). Also, ${gap}.`,
    );
    expect(text(2001)).toContain("Same fit as the saved targets");
    expect(
      impactText(
        WEEK,
        TARGETS,
        { ...TARGETS, kcal: 3000 },
        "preview",
        43,
        String,
      ),
    ).toContain("With the preview, **5 of 7 days** land on target (was 0)");
  });
});
