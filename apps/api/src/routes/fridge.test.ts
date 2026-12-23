import type { FridgeWeek, StockItem } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { createApp } from "../app.ts";
import {
  ingredient,
  mealEntry,
  planWeek,
  recipe,
  recipeIngredient,
} from "../db/schema.ts";
import { freshDb } from "../test-db.ts";

const RICE = 1;
const EGG = 2;
const OMELETTE = 1;
const TODAY = "2026-09-30";
const WEEK = "/api/plans/2026-W40";

const item = (
  ingredientId: number,
  grams: number,
  over: Partial<StockItem> = {},
): StockItem => ({
  ingredientId,
  place: "fridge",
  grams,
  useBy: null,
  ...over,
});

/** Rice in grams, and an omelette for two: 4 eggs of 60 g. The clock is Wed 30 Sep 2026, noon. */
async function setup(stock: StockItem[] = []) {
  const db = freshDb();
  const app = createApp({
    db,
    version: "test",
    now: () => new Date(2026, 8, 30, 12, 0, 0),
  });
  const food = {
    category: "grains",
    source: "manual",
    kcal100g: 100,
    carbs100g: 0,
    protein100g: 0,
    fat100g: 0,
    updatedAt: "x",
  } as const;
  db.insert(ingredient)
    .values([
      { ...food, id: RICE, name: "Rice", defaultUnit: "g" },
      { ...food, id: EGG, name: "Egg", defaultUnit: "piece", gramsPerUnit: 60 },
    ])
    .run();
  db.insert(recipe)
    .values({
      id: OMELETTE,
      name: "Omelette",
      mealTypes: ["breakfast"],
      servings: 2,
      updatedAt: "x",
    })
    .run();
  db.insert(recipeIngredient)
    .values({
      recipeId: OMELETTE,
      ingredientId: EGG,
      quantity: 4,
      unit: "piece",
      position: 0,
    })
    .run();
  const send = (method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const week = async (isoWeek = "2026-W40") =>
    (await send("GET", `/api/fridge/${isoWeek}`)).json() as Promise<FridgeWeek>;
  const change = (ingredientIds: number[], next: StockItem[]) =>
    send("PUT", "/api/fridge/stock", { ingredientIds, stock: next });
  /** Plans a food for today's lunch, and gives its id. */
  const plan = async (over: object = { recipeId: OMELETTE, servings: 1 }) => {
    const body = { date: TODAY, slot: "lunch", ...over };
    const res = await send("POST", `${WEEK}/entries`, body);
    return ((await res.json()) as { id: number }).id;
  };
  const eat = (id: number, body?: object) =>
    send("POST", `${WEEK}/entries/${id}/eaten`, body ?? {});
  const uneat = (id: number) => send("DELETE", `${WEEK}/entries/${id}/eaten`);
  if (stock.length)
    await change([...new Set(stock.map((s) => s.ingredientId))], stock);
  /** Grams at home. */
  const left = async (id: number) =>
    (await week()).stock
      .filter((s) => s.ingredientId === id)
      .reduce((sum, s) => sum + s.grams, 0);
  return { db, send, week, change, plan, eat, uneat, left };
}

it("replaces the stock of the foods it names, and only those", async () => {
  const { change, week } = await setup([item(RICE, 500), item(EGG, 240)]);
  const rice = [
    item(RICE, 100, { useBy: "2026-10-02" }),
    item(RICE, 900, { place: "pantry" }),
  ];
  expect((await change([RICE], rice)).status).toBe(204);
  expect((await week()).stock).toEqual([...rice, item(EGG, 240)]);
  await change([RICE], []);
  expect((await week()).stock).toEqual([item(EGG, 240)]);
});

it("refuses a wrong stock or an unknown food, and changes nothing", async () => {
  const { change, week } = await setup([item(RICE, 500)]);
  expect((await change([RICE], [item(RICE, -1)])).status).toBe(400);
  expect((await change([RICE, 9], [item(9, 10)])).status).toBe(404);
  expect((await week()).stock).toEqual([item(RICE, 500)]);
});

it("gives the week's meals in the order they are eaten, in grams", async () => {
  const { plan, week, send } = await setup();
  const dinner = await plan({
    slot: "dinner",
    ingredientId: RICE,
    quantity: 80,
  });
  const lunch = await plan();
  const { meals, foods } = await week();
  expect(foods.map(({ name }) => name)).toEqual(["Egg", "Rice"]);
  expect(meals).toEqual([
    {
      id: lunch,
      date: TODAY,
      slot: "lunch",
      servings: 1,
      isEaten: false,
      recipe: {
        id: OMELETTE,
        name: "Omelette",
        drawing: null,
        mealType: "breakfast",
        servings: 2,
      },
      foods: [{ ingredientId: EGG, grams: 120 }],
    },
    {
      id: dinner,
      date: TODAY,
      slot: "dinner",
      servings: 80,
      isEaten: false,
      recipe: null,
      foods: [{ ingredientId: RICE, grams: 80 }],
    },
  ]);
  expect((await week("2026-W41")).meals).toEqual([]);
  expect((await send("GET", "/api/fridge/2026-W99")).status).toBe(400);
});

it("still gives a hidden ingredient that is at home, and no other", async () => {
  const { send, change, week } = await setup([item(RICE, 500)]);
  await send("PUT", "/api/ingredients/archived", {
    ids: [RICE],
    archived: true,
  });
  expect((await week()).foods.map(({ name }) => name)).toEqual(["Egg", "Rice"]);
  await change([RICE], []);
  expect((await week()).foods.map(({ name }) => name)).toEqual(["Egg"]);
});

it("takes the food of a meal out when it is eaten, and puts it back as it was", async () => {
  const stock = [
    item(EGG, 60, { useBy: "2026-10-01" }),
    item(EGG, 300, { place: "freezer", useBy: "2026-12-01" }),
  ];
  const { plan, eat, uneat, week } = await setup(stock);
  const id = await plan();
  expect((await week()).stock).toEqual(stock);
  await eat(id);
  expect((await week()).stock).toEqual([{ ...stock[1], grams: 240 }]);
  await eat(id); // Twice: taken once
  expect((await week()).stock).toEqual([{ ...stock[1], grams: 240 }]);
  await uneat(id);
  expect((await week()).stock).toEqual(stock);
});

it("takes what was eaten, not what was planned", async () => {
  const { plan, eat, left, week } = await setup([item(EGG, 600)]);
  const id = await plan();
  await eat(id, { servings: 2 });
  expect(await left(EGG)).toBe(360);
  expect((await week()).meals[0]).toMatchObject({
    isEaten: true,
    servings: 2,
    foods: [{ grams: 240 }],
  });
});

it("follows a food logged at once, changed, deleted, then put back", async () => {
  const { plan, send, left } = await setup([item(RICE, 500)]);
  const id = await plan({ ingredientId: RICE, quantity: 80, logged: true });
  expect(await left(RICE)).toBe(420);
  await send("PATCH", `${WEEK}/entries/${id}`, { servings: 100 });
  expect(await left(RICE)).toBe(400);
  await send("PATCH", `${WEEK}/entries/${id}`, { slot: "dinner" });
  expect(await left(RICE)).toBe(400);
  await send("DELETE", `${WEEK}/entries/${id}`);
  expect(await left(RICE)).toBe(500);
  const put = {
    id,
    date: TODAY,
    slot: "dinner",
    position: 0,
    recipeId: null,
    ingredientId: RICE,
    servings: 100,
    eatenServings: 100,
    eatenAt: "x",
  };
  await send("POST", "/api/plans/changes", { put: [put], remove: [] });
  expect(await left(RICE)).toBe(400);
  await send("PUT", `${WEEK}/days/${TODAY}`, []);
  expect(await left(RICE)).toBe(500);
});

it("takes out a meal copied to today, not one copied to a day to come", async () => {
  const { plan, send, left } = await setup([item(RICE, 500)]);
  await plan({ ingredientId: RICE, quantity: 80 });
  const copy = (date: string) =>
    send("POST", `${WEEK}/copy-meal`, { from: TODAY, date, slot: "lunch" });
  await copy("2026-10-01");
  expect(await left(RICE)).toBe(500);
  await copy(TODAY);
  expect(await left(RICE)).toBe(420);
});

it("gives nothing back for a meal eaten before the stock existed", async () => {
  const { db, uneat, left } = await setup([item(RICE, 500)]);
  db.insert(planWeek).values({ isoWeek: "2026-W40" }).run();
  db.insert(mealEntry)
    .values({
      id: 7,
      isoWeek: "2026-W40",
      date: TODAY,
      slot: "lunch",
      ingredientId: RICE,
      servings: 80,
      eatenServings: 80,
      eatenAt: "x",
      position: 0,
    })
    .run();
  await uneat(7);
  expect(await left(RICE)).toBe(500);
});

it("lets a food just created be deleted, with its stock", async () => {
  const { send, week } = await setup([item(RICE, 500)]);
  expect((await send("DELETE", `/api/ingredients/${RICE}`)).status).toBe(204);
  expect((await week()).stock).toEqual([]);
});
