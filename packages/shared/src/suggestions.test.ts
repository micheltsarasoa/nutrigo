import { expect, it } from "vitest";
import { suggestMeals } from "./suggestions.ts";

it("fills compatible future slots against the remaining target and leaves populated slots alone", () => {
  const recipes = [
    {
      id: 1,
      name: "Rice",
      mealType: "lunch",
      nutritionPerServing: { kcal: 400, protein: 5 },
    },
    {
      id: 2,
      name: "Beans",
      mealType: "lunch",
      nutritionPerServing: { kcal: 400, protein: 30 },
    },
    {
      id: 3,
      name: "Soup",
      mealType: "dinner",
      nutritionPerServing: { kcal: 300, protein: 20 },
    },
  ] as const;
  const entries = [
    {
      date: "2026-10-02",
      slot: "dinner",
      recipeId: 3,
      servings: 1,
      kcalPerServing: 300,
    },
  ] as const;
  expect(
    suggestMeals(["2026-10-01", "2026-10-02"], "2026-10-02", recipes, entries, {
      kcal: 1300,
      protein: 70,
    }),
  ).toMatchObject([{ date: "2026-10-02", slot: "lunch", recipeId: 2 }]);
  expect(
    suggestMeals(["2026-10-02"], "2026-10-02", recipes, entries, null),
  ).toEqual([]);
});
