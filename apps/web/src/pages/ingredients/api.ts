import { Ingredient, type IngredientPatch } from "@nutrigo/shared";

export async function changeFood(id: number, patch: IngredientPatch) {
  const res = await fetch(`/api/ingredients/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error();
  return Ingredient.parse(await res.json());
}
