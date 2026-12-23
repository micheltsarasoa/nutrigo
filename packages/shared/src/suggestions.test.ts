import { expect, it } from "vitest";
import { suggestMeals } from "./suggestions.ts";

it("fills compatible future slots against the remaining target and leaves populated slots alone", () => {
  const recipes = [
    {
      id: 1,
      name: "Rice",
      mealTypes: ["lunch"],
      nutritionPerServing: { kcal: 400, protein: 5 },
    },
    {
      id: 2,
      name: "Beans",
      mealTypes: ["dinner", "lunch"],
      nutritionPerServing: { kcal: 400, protein: 30 },
    },
    {
      id: 3,
      name: "Soup",
      mealTypes: ["dinner"],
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

it("gives each meal its share of the kcal, with a cap, and says what it aims at", () => {
  const recipe = (id: number, meal: "breakfast" | "snack") =>
    ({
      id,
      name: meal,
      mealTypes: [meal],
      nutritionPerServing: { kcal: 400, protein: 20 },
    }) as const;
  const recipes = [recipe(1, "breakfast"), recipe(2, "snack")];
  // An empty day of 2000 kcal: 22% for breakfast, 12% for the snack.
  expect(
    suggestMeals(["2026-10-02"], "2026-10-02", recipes, [], {
      kcal: 2000,
      protein: null,
      carbs: null,
      fat: null,
    }),
  ).toMatchObject([
    { slot: "breakfast", aimKcal: 440, servings: 1 },
    { slot: "snack", aimKcal: 240, servings: 0.5 },
  ]);
  // Only the snack is open: it doesn't take all the kcal left, but 20% of the goal at most.
  const others = (["breakfast", "lunch", "dinner"] as const).map((slot) => ({
    date: "2026-10-02",
    slot,
    recipeId: null,
    servings: 1,
    kcalPerServing: 300,
  }));
  expect(
    suggestMeals(["2026-10-02"], "2026-10-02", recipes, others, {
      kcal: 2000,
      protein: null,
      carbs: null,
      fat: null,
    }),
  ).toMatchObject([{ slot: "snack", aimKcal: 400, servings: 1 }]);
});
