import type { IngredientCandidate } from "@nutrigo/shared";
import { expect, it } from "vitest";
import {
  blankDraft,
  type Draft,
  draftOf,
  draftOfCandidate,
  inputOf,
  previewOf,
  problemsOf,
} from "./draft.ts";
import { food } from "./fixtures.ts";

const OATS = food({ portionG: 50, secondName: "avoine", fibre100g: null });
const written = (over: Partial<Draft> = {}): Draft => ({
  ...blankDraft("grains"),
  name: "Rice",
  kcal: "130",
  carbs: "28",
  protein: "2,7",
  fat: "0,3",
  ...over,
});
const problems = (over: Partial<Draft>) => problemsOf(written(over), [OATS]);

it("gives back the ingredient it was opened with", () => {
  const egg = food({
    defaultUnit: "piece",
    gramsPerUnit: 62.5,
    priceCents: 240,
    pricePackQty: 6,
    pricePackUnit: "piece",
  });
  expect(draftOf(egg)).toMatchObject({ gramsPerUnit: "62,5", price: "2,4" });
  expect(inputOf(draftOf(egg))).toMatchObject({
    name: "Oats",
    kcal100g: 370,
    protein100g: 13.5,
    defaultUnit: "piece",
    gramsPerUnit: 62.5,
    priceCents: 240,
    pricePackQty: 6,
    pricePackUnit: "piece",
  });
  expect(inputOf(draftOf(OATS))).toMatchObject({
    secondName: "avoine",
    portionG: 50,
    fibre100g: null,
    gramsPerUnit: null,
    priceCents: null,
  });
});

it("has no weight for one unit in grams, and no pack without a price", () => {
  expect(
    inputOf(written({ unit: "g", gramsPerUnit: "60", packQty: "400" })),
  ).toMatchObject({
    gramsPerUnit: null,
    priceCents: null,
    pricePackQty: null,
    pricePackUnit: null,
  });
});

it("starts from an imported food: what is missing stays empty", () => {
  const skyr: IngredientCandidate = {
    source: "off",
    externalId: "3329770077003",
    name: "Skyr nature 0%",
    category: "others",
    kcal100g: 57,
    protein100g: 9.5,
    packQty: 800,
    packUnit: "g",
  };
  expect(draftOfCandidate(skyr)).toMatchObject({
    name: "Skyr nature 0%",
    kcal: "57",
    protein: "9,5",
    carbs: "",
    price: "",
    packQty: "800",
  });
});

it("says what to fix", () => {
  expect(problems({})).toEqual({});
  expect(Object.keys(problemsOf(blankDraft("dairy"), []))).toEqual([
    "name",
    "kcal",
    "carbs",
    "protein",
    "fat",
  ]);
  expect(problems({ name: " oats " }).name).toContain("“Oats” already exists");
  expect(problemsOf(written({ name: "Oats" }), [OATS], OATS.id)).toEqual({});
  expect(problems({ kcal: "901" }).kcal).toContain("900");
  expect(problems({ kcal: "-1" }).kcal).toBe("Can’t be negative");
  expect(problems({ fat: "a lot" }).fat).toContain("Type a number");
  expect(problems({ carbs: "60", protein: "50" }).carbs).toContain(
    "add up to 110,3 g",
  );
  expect(problems({ sugars: "30" }).sugars).toContain("at most 28 g");
  expect(problems({ unit: "piece" }).gramsPerUnit).toContain("how many grams");
  expect(problems({ portion: "0" }).portion).toBe("Must be more than 0");
  expect(problems({ price: "2" }).packQty).toContain("Add the pack size");
  expect(
    problems({ price: "2", packQty: "6", packUnit: "piece" }).packQty,
  ).toContain("counted in pieces");
});

it("previews what is typed, even when it isn’t finished", () => {
  expect(previewOf(written({ kcal: "", protein: "x" }))).toMatchObject({
    name: "Rice",
    kcal100g: 0,
    carbs100g: 28,
    protein100g: 0,
    costPer100g: null,
  });
  expect(previewOf(written({ price: "2", packQty: "500" })).costPer100g).toBe(
    40,
  );
});
