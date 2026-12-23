import type { MealEntry, RecipeSummary } from "@nutrigo/shared";
import { libraryOf, type LibraryRecipe } from "./library.ts";

export const summary = (over: Partial<RecipeSummary> = {}): RecipeSummary => ({
  id: 1,
  name: "Porridge",
  mealTypes: ["breakfast"],
  rating: null,
  photoPath: null,
  kcalPerServing: 400,
  proteinPerServing: 10,
  healthScore: 6,
  totalMin: 25,
  plannedMeals: [],
  eatenCount: 0,
  ...over,
});

export const meal = (over: Partial<MealEntry> = {}) =>
  ({
    id: 1,
    date: "2026-10-23",
    slot: "dinner",
    recipeId: 1,
    recipeName: "Porridge",
    servings: 1,
    kcalPerServing: 400,
    ...over,
  }) as MealEntry;

export const recipe = (over: Partial<LibraryRecipe> = {}): LibraryRecipe => ({
  ...libraryOf([summary()], [])[0]!,
  ...over,
});
