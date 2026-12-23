import { expect, it } from "vitest";
import { libraryAdvice } from "./advice.ts";
import { recipe } from "./fixtures.ts";

const lunch = (protein: number) =>
  recipe({ mealTypes: ["lunch"], proteinPerServing: protein });
const dinner = (protein: number) =>
  recipe({ mealTypes: ["dinner"], proteinPerServing: protein });

it("asks for a first recipe", () => {
  expect(libraryAdvice([]).action).toEqual({ kind: "new" });
});

it("points at the meal with the least protein, when a recipe has more", () => {
  // Of 400 kcal, 10 g is 10% of the energy and 30 g is 30%.
  const advice = libraryAdvice([lunch(10), lunch(30), dinner(40), dinner(40)]);
  expect(advice.action).toEqual({ kind: "protein", meal: "lunch" });
  expect(advice.text).toBe(
    "Lunches get **20% of their energy from protein**, the lowest of your meals. 1 high-protein one is already here.",
  );
});

it("else suggests the health score", () => {
  expect(libraryAdvice([lunch(10), lunch(20)])).toMatchObject({
    text: "**1 recipe in the sweet spot.** Sort by health score to see the best first.",
    action: { kind: "health" },
  });
});
