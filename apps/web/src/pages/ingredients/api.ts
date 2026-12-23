import {
  Ingredient,
  IngredientCandidate,
  IngredientInput,
  type IngredientPatch,
  IngredientReplaced,
  type NutritionSource,
} from "@nutrigo/shared";
import { z } from "zod";

/** The server refused, and says why in plain words. */
export class Refused extends Error {}

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 409) {
    const { error } = (await res.json()) as { error: { message: string } };
    throw new Refused(`${error.message}.`);
  }
  if (!res.ok) throw new Error();
  return res;
}
const PATH = "/api/ingredients";

export const changeFood = async (id: number, patch: IngredientPatch) =>
  Ingredient.parse(await (await send("PATCH", `${PATH}/${id}`, patch)).json());

/** Every value the editor can change. */
export const saveFood = (id: number, food: IngredientInput) =>
  changeFood(id, IngredientInput.parse(food));

type Origin = { source: NutritionSource; externalId: string };
export async function createFood(
  input: IngredientInput,
  origin?: Origin | null,
) {
  const res = origin
    ? await send("POST", `${PATH}/import`, {
        source: origin.source,
        externalId: origin.externalId,
        ingredient: input,
      })
    : await send("POST", PATH, input);
  return Ingredient.parse(await res.json());
}

/** For an ingredient just created. The others are hidden: see hideFoods. */
export const eraseFood = (id: number) => send("DELETE", `${PATH}/${id}`);

export const hideFoods = (ids: number[], archived = true) =>
  send("PUT", `${PATH}/archived`, { ids, archived });

/** Gives what puts every recipe back. */
export async function replaceFood(
  id: number,
  by: number,
  match: "weight" | "energy",
) {
  const url = `${PATH}/${id}/replace`;
  const res = await send("POST", url, { ingredientId: by, match });
  const { before } = IngredientReplaced.parse(await res.json());
  return () => send("POST", `${url}/undo`, { ingredientId: by, lines: before });
}

/** GET /api/ingredients/search */
export const SearchAnswer = z.object({
  items: z.array(IngredientCandidate),
  offUnavailable: z.boolean(),
  /** The source is turned off in the settings. */
  manualOnly: z.boolean(),
});
export const searchUrl = (query: string, source: NutritionSource) =>
  `${PATH}/search?${new URLSearchParams({ q: query, source })}`;
export const ciqualUrl = (query: string) => searchUrl(query, "ciqual");
