import { describe, expect, it } from "vitest";
import {
  balanced,
  balanceOf,
  changesOf,
  draftOf,
  isDirty,
  problemOf,
  retyped,
  stepped,
  typed,
} from "./draft.ts";

const SAVED = { kcal: 2200, carbs: 240, protein: 160, fat: 75 };
const type = (text: Partial<Record<keyof typeof SAVED, string>>) =>
  Object.entries(text).reduce(
    (draft, [key, value]) => typed(draft, key as "kcal", value, "g"),
    draftOf(SAVED, "g"),
  );

describe("the draft", () => {
  it("starts at the saved targets, in grams or in % of the kcal", () => {
    expect(draftOf(SAVED, "g").text).toEqual({
      kcal: "2200",
      carbs: "240",
      protein: "160",
      fat: "75",
    });
    expect(draftOf(SAVED, "pct").text).toEqual({
      kcal: "2200",
      carbs: "43,6",
      protein: "29,1",
      fat: "30,7",
    });
    expect(draftOf(null, "g").text.kcal).toBe("");
  });

  it("reads what is typed, with a separator for the thousands or a comma", () => {
    for (const text of ["2100", "2 100", "2,100", "2.100"])
      expect(type({ kcal: text }).values.kcal).toBe(2100);
    expect(type({ fat: "70,5" }).values.fat).toBe(70.5);
  });

  it("moves the grams with the kcal in % of the kcal", () => {
    const draft = typed(
      typed(draftOf(SAVED, "pct"), "carbs", "50", "pct"),
      "kcal",
      "2000",
      "pct",
    );
    expect(draft.values.carbs).toBe(250);
  });

  it("keeps the grams when only the way to write them changes", () => {
    const draft = type({ carbs: "241" });
    expect(retyped(draft, "pct").values.carbs).toBe(241);
    expect(retyped(retyped(draft, "pct"), "g").text.carbs).toBe("241");
  });

  it("is changed when a value is, or can't be read", () => {
    expect(isDirty(type({ kcal: "2200" }), SAVED)).toBe(false);
    expect(isDirty(type({ kcal: "2210" }), SAVED)).toBe(true);
    expect(isDirty(type({ carbs: "abc" }), SAVED)).toBe(true);
    expect(isDirty(draftOf(null, "g"), null)).toBe(false);
    // A macro that was never saved is not a change.
    const noFat = { ...SAVED, fat: null };
    expect(isDirty(draftOf(noFat, "g"), noFat)).toBe(false);
  });

  it("lists the changes", () => {
    expect(changesOf(type({ kcal: "2300", fat: "" }), SAVED)).toEqual([
      { key: "kcal", from: 2200, to: 2300 },
      { key: "fat", from: 75, to: null },
    ]);
  });
});

it.each([
  ["kcal", "", "g", "Enter your daily calories, like 2200."],
  ["kcal", "lots", "g", "Numbers only, like 2200."],
  ["kcal", "799", "g", "Below 800 kcal isn’t a safe daily target."],
  ["kcal", "6001", "g", "Over 6000 kcal a day looks like a typo."],
  ["carbs", "", "g", "Enter a value. 0 is fine."],
  ["carbs", "x", "g", "Numbers only."],
  ["fat", "-1", "g", "Fat can’t be negative."],
  ["protein", "401", "g", "Over 400 g of protein looks like a typo."],
  ["protein", "101", "pct", "A share can’t be over 100%."],
  ["protein", "0", "g", ""],
] as const)("%s %j in %s: %s", (key, text, mode, problem) => {
  expect(problemOf(key, text, mode, String)).toBe(problem);
});

describe("the balance of the macros", () => {
  it("is good up to 5%, a warning over 15%", () => {
    expect(balanceOf(SAVED)).toMatchObject({ level: "ok", macroKcal: 2275 });
    expect(balanceOf({ ...SAVED, kcal: 2000 }).level).toBe("note");
    expect(balanceOf({ ...SAVED, kcal: 1500 }).level).toBe("warn");
    expect(balanceOf({ ...SAVED, fat: NaN }).level).toBe("none");
  });

  it("is restored with the carbs and the fat, the protein stays", () => {
    const next = balanced({ ...SAVED, kcal: 1800 });
    expect(next.protein).toBe(160);
    expect(balanceOf(next).level).toBe("ok");
  });

  it("lowers the protein too when it takes all the kcal", () => {
    expect(
      balanced({ kcal: 800, carbs: 100, protein: 300, fat: 0 }),
    ).toMatchObject({ protein: 150, carbs: 50 });
  });
});

it.each([
  ["kcal", "2200", 1, false, "2210"],
  ["kcal", "2 200", -1, true, "2100"],
  ["kcal", "2205", 1, false, "2220"],
  ["kcal", "", 1, false, "2010"],
  ["fat", "43,5", 1, false, "45"],
  ["fat", "0", -1, false, "0"],
  ["protein", "abc", 1, true, "10"],
] as const)(
  "%s %j moves by %i (shift: %s) to %s",
  (key, text, way, big, to) => {
    expect(stepped(key, text, way, big)).toBe(to);
  },
);
