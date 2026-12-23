import {
  type MealType,
  PlanChange,
  PlanChanged,
  RecipeDetail,
  RecipeInput,
  RecipesArchived,
} from "@nutrigo/shared";

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error();
  return res;
}

export const readRecipe = async (id: number) =>
  RecipeDetail.parse(await (await send("GET", `/api/recipes/${id}`)).json());

export const createRecipe = async (input: RecipeInput) =>
  RecipeDetail.parse(await (await send("POST", "/api/recipes", input)).json());

/** `recipe` may be a whole recipe: only what the editor can change is sent. */
export const saveRecipe = async (id: number, recipe: RecipeInput) =>
  RecipeDetail.parse(
    await (
      await send("PATCH", `/api/recipes/${id}`, RecipeInput.parse(recipe))
    ).json(),
  );

/** For a recipe just created. The others are hidden: see hideRecipes. */
export const eraseRecipe = (id: number) => send("DELETE", `/api/recipes/${id}`);

export const saveFavourites = (ids: number[], favourite: boolean) =>
  send("PUT", "/api/recipes/favourites", { ids, favourite });

/** Gives the day marked before. */
export async function markCooked(id: number, date: string | null) {
  const res = await send("PUT", `/api/recipes/${id}/cooked`, { date });
  return ((await res.json()) as { before: string | null }).before;
}

export async function changePlan(change: PlanChange) {
  const res = await send("POST", "/api/plans/changes", change);
  return PlanChanged.parse(await res.json()).added;
}

/** Hides them and takes their planned meals off the plan. Gives what brings all of it back. */
export async function hideRecipes(ids: number[]) {
  const url = "/api/recipes/archived";
  const res = await send("PUT", url, { ids, archived: true });
  const { meals } = RecipesArchived.parse(await res.json());
  return async () => {
    await send("PUT", url, { ids, archived: false });
    if (meals.length) await changePlan({ put: meals, remove: [] });
  };
}

export type Spot = { date: string; slot: MealType };
