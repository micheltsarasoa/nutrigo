import type { RecipeSummary, ShoppingList } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { createApp } from "../app.ts";
import { freshDb } from "../test-db.ts";
import { DEMO_NOW, seedDemo } from "./demo.ts";

it("gives the figures shown on the prototype", async () => {
  const db = freshDb();
  seedDemo(db);
  const app = createApp({ db, version: "demo", now: () => DEMO_NOW });
  const get = async <T>(path: string) =>
    (await app.request(path)).json() as Promise<T>;

  // recipes.html. Its values are computed from the ingredients, like ours;
  // today.html and plan.html use hand-written ones, so their totals differ by a few percent.
  const recipes = await get<RecipeSummary[]>("/api/recipes");
  const kcal = (name: string) =>
    Math.round(recipes.find((r) => r.name === name)!.kcalPerServing);
  expect(recipes).toHaveLength(25);
  expect(kcal("Bœuf bourguignon")).toBe(505);
  expect(kcal("Bol skyr, avoine & myrtilles")).toBe(340);

  expect(await get("/api/ingredients")).toHaveLength(62);

  // groceries.html: 58 items, 8 at home, about 173,63 €
  const list = await get<ShoppingList>("/api/shopping-lists/2026-W43");
  expect(list.items).toHaveLength(58);
  const toBuy = list.items.filter((i) => !i.atHome);
  expect(toBuy).toHaveLength(50);
  const cost = toBuy.reduce((sum, i) => sum + (i.estCostCents ?? 0), 0);
  expect(cost).toBe(17363);
});
