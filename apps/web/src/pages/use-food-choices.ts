import { Ingredient, RecipeSummary, nutritionPerGram } from "@nutrigo/shared";
import { useEffect, useState } from "react";
import type { PickerRecipe } from "../design-system/organisms/RecipePicker/index.ts";

export function useFoodChoices(
  open: boolean,
  query: string,
  includeIngredients = true,
) {
  const [results, setResults] = useState<PickerRecipe[] | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const get = async (url: string) => {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error();
      return res.json() as Promise<unknown>;
    };
    const params = new URLSearchParams({ q: query.trim() });
    void Promise.all([
      get(
        `/api/recipes?${new URLSearchParams({ sort: "name", ...(query.trim() ? { q: query.trim() } : {}) })}`,
      )
        .then((data) => RecipeSummary.array().parse(data))
        .catch(() => []),
      includeIngredients
        ? get(`/api/ingredients?${params}`)
            .then((data) => Ingredient.array().parse(data))
            .catch(() => [])
        : Promise.resolve([]),
    ]).then(([recipes, foods]) => {
      if (controller.signal.aborted) return;
      setResults([
        ...recipes.map((recipe) => ({
          id: recipe.id,
          title: recipe.name,
          mealType: recipe.mealType,
          kcalPerServing: Math.round(recipe.kcalPerServing),
          photo: recipe.photoPath,
          mosaic: [],
        })),
        ...foods.map((food) => ({
          id: food.id,
          title: food.name,
          mealType: "snack" as const,
          ingredient: true,
          kcalPerServing: nutritionPerGram(food).kcal,
          photo: null,
          mosaic: [],
        })),
      ]);
    });
    return () => controller.abort();
  }, [open, query, includeIngredients]);
  return results;
}
