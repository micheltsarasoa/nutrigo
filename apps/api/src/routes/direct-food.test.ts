import { expect, it } from "vitest";
import { createApp } from "../app.ts";
import { freshDb } from "../test-db.ts";

it("logs food in grams and includes a future ingredient in the shopping list", async () => {
  const app = createApp({
    db: freshDb(),
    version: "test",
    now: () => new Date("2026-10-01T12:00:00Z"),
  });
  const send = (method: string, url: string, body?: unknown) =>
    app.request(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const ingredient = (await (
    await send("POST", "/api/ingredients", {
      name: "Rice",
      category: "grains",
      defaultUnit: "g",
      kcal100g: 360,
      carbs100g: 80,
      protein100g: 7,
      fat100g: 1,
    })
  ).json()) as { id: number };
  const url = "/api/plans/2026-W40/entries";
  const log = await send("POST", url, {
    date: "2026-10-01",
    slot: "lunch",
    ingredientId: ingredient.id,
    quantity: 75,
    logged: true,
  });
  expect(log.status).toBe(201);
  expect(await log.json()).toMatchObject({
    recipeName: "Rice",
    servings: 75,
    eatenServings: 75,
  });
  expect(
    await (await send("GET", "/api/nutrition/day/2026-10-01")).json(),
  ).toMatchObject({ eaten: { kcal: 270, carbs: 60 } });
  const planned = await send("POST", url, {
    date: "2026-10-02",
    slot: "dinner",
    ingredientId: ingredient.id,
    quantity: 100,
    logged: true,
  });
  expect(await planned.json()).toMatchObject({ eatenAt: null });
  const generated = await send(
    "POST",
    "/api/shopping-lists/2026-W40/generate",
    { mode: "create", scope: "remaining" },
  );
  expect(await generated.json()).toMatchObject({
    items: [{ label: "Rice", quantity: 100, unit: "g" }],
  });
});

it("previews a local suggestion and rejects a stale confirmation", async () => {
  const app = createApp({
    db: freshDb(),
    version: "test",
    now: () => new Date("2026-10-04T12:00:00Z"),
  });
  const send = (method: string, url: string, body?: unknown) =>
    app.request(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  await send("PUT", "/api/targets", { kcal: 2000, protein: 75 });
  const food = (await (
    await send("POST", "/api/ingredients", {
      name: "Beans",
      category: "protein",
      defaultUnit: "g",
      kcal100g: 150,
      carbs100g: 20,
      protein100g: 12,
      fat100g: 1,
    })
  ).json()) as { id: number };
  await send("POST", "/api/recipes", {
    name: "Beans",
    mealType: "dinner",
    servings: 1,
    steps: [],
    tools: [],
    ingredients: [{ ingredientId: food.id, quantity: 300, unit: "g" }],
  });
  const path = "/api/plans/2026-W40/suggestions";
  const first = (await (await send("GET", path)).json()) as {
    date: string;
    slot: string;
  }[];
  expect(first).toMatchObject([{ date: "2026-10-04", slot: "dinner" }]);
  expect((await send("POST", path, first)).status).toBe(200);
  expect((await send("POST", path, first)).status).toBe(409);
  expect(await (await send("GET", path)).json()).toEqual([]);
});
