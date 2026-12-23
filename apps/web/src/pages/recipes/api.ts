import { type RecipeDetail, RecipeInput } from "@nutrigo/shared";

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && res.status !== 409) throw new Error();
  return res;
}

export const saveFavourites = (ids: number[], favourite: boolean) =>
  send("PUT", "/api/recipes/favourites", { ids, favourite });

export const saveRating = (recipe: RecipeDetail, rating: number) =>
  send("PATCH", `/api/recipes/${recipe.id}`, {
    ...RecipeInput.parse(recipe),
    rating,
  });

/** False when the owner changes their mind. */
export async function deleteRecipe({ id, name }: { id: number; name: string }) {
  if (!confirm(`Delete ${name}?`)) return false;
  const url = `/api/recipes/${id}`;
  const res = await send("DELETE", url);
  if (res.status !== 409) return true;
  const { plannedMeals } = (await res.json()) as {
    plannedMeals: { date: string; slot: string }[];
  };
  const meals = plannedMeals.map(({ date, slot }) => `${date} · ${slot}`);
  if (
    !confirm(
      ["Delete anyway? These planned meals go too:", ...meals].join("\n"),
    )
  )
    return false;
  await send("DELETE", `${url}?unplan=true`);
  return true;
}
