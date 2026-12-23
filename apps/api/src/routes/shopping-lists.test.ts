import type { ShoppingList } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import {
  ingredient,
  mealEntry,
  planWeek,
  recipe,
  recipeIngredient,
} from "../db/schema.ts";
import { freshDb } from "../test-db.ts";

type Item = {
  id: number;
  ingredientId: number | null;
  label: string;
  category: string;
  quantity: number | null;
  unit: string | null;
  estCostCents: number | null;
  actualCostCents: number | null;
  purchasedAt: string | null;
  updatedAt: string;
  noLongerInPlan?: boolean;
  atHome?: boolean;
};
type List = {
  isoWeek: string;
  items: Item[];
  estimatedCents: number;
  actualCents: number;
  excludedCount: number;
};
const json = <T>(res: Response) => res.json() as Promise<T>;
const W = "/api/shopping-lists/2026-W40";

// W40 plan: oats 60 g + 80 g + 40 g (3 recipes, priced €1.20 per 500 g) and salt 1 g (no price).
const setup = (now?: () => Date) => {
  const db = freshDb();
  const app = createApp({ db, version: "test", now });
  const ing = (id: number, name: string, price?: boolean) =>
    db
      .insert(ingredient)
      .values({
        id,
        name,
        category: id === 1 ? "grains" : "others",
        source: "manual",
        kcal100g: 1,
        carbs100g: 0,
        protein100g: 0,
        fat100g: 0,
        defaultUnit: "g",
        updatedAt: "x",
        ...(price
          ? { priceCents: 120, pricePackQty: 500, pricePackUnit: "g" as const }
          : {}),
      })
      .run();
  ing(1, "Oats", true);
  ing(2, "Salt");
  db.insert(planWeek).values({ isoWeek: "2026-W40" }).run();
  [60, 80, 40].forEach((grams, i) => {
    const id = i + 1;
    db.insert(recipe)
      .values({
        id,
        name: `R${id}`,
        mealTypes: ["lunch"],
        servings: 1,
        updatedAt: "x",
      })
      .run();
    db.insert(recipeIngredient)
      .values({
        recipeId: id,
        ingredientId: 1,
        quantity: grams,
        unit: "g",
        position: 0,
      })
      .run();
    db.insert(mealEntry)
      .values({
        isoWeek: "2026-W40",
        date: "2026-09-28",
        slot: "lunch",
        recipeId: id,
        servings: 1,
        position: i,
      })
      .run();
  });
  db.insert(recipeIngredient)
    .values({
      recipeId: 1,
      ingredientId: 2,
      quantity: 1,
      unit: "g",
      position: 1,
    })
    .run();
  const send = (method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const generate = (mode = "create", week = W) =>
    send("POST", `${week}/generate`, { mode });
  const list = async () => json<List>(await send("GET", W));
  return { db, send, generate, list };
};

describe("POST /generate", () => {
  it("AC-1/AC-3/AC-4: merges oats to 180 g, costs one pack, flags the unpriced item", async () => {
    const { generate } = setup();
    const res = await generate();
    expect(res.status).toBe(200);
    const body = await json<List>(res);
    expect(body.items.find((i) => i.label === "Oats")).toMatchObject({
      quantity: 180,
      unit: "g",
      category: "grains",
      estCostCents: 120,
    });
    expect(body.items.find((i) => i.label === "Salt")?.estCostCents).toBeNull();
    expect(body.estimatedCents).toBe(120);
    expect(body.excludedCount).toBe(1);
  });

  it("404 without a plan, 409 when the list exists", async () => {
    const { generate } = setup();
    expect(
      (await generate("create", "/api/shopping-lists/2026-W41")).status,
    ).toBe(404);
    await generate();
    expect((await generate()).status).toBe(409);
  });

  it("400 for an invalid week or mode", async () => {
    const { send } = setup();
    expect(
      (
        await send("POST", "/api/shopping-lists/nope/generate", {
          mode: "create",
        })
      ).status,
    ).toBe(400);
    expect((await send("POST", `${W}/generate`, { mode: "x" })).status).toBe(
      400,
    );
  });

  it("keeps the estimate when a price changes behind its back", async () => {
    const { db, generate, list } = setup();
    await generate();
    db.$client
      .prepare("update ingredient set price_cents = 999 where id = 1")
      .run();
    expect(
      (await list()).items.find((i) => i.label === "Oats")?.estCostCents,
    ).toBe(120);
  });

  it("AC-5: regenerate keeps ticks, actual prices and manual items, flags removed ticked ones", async () => {
    const { db, send, generate, list } = setup();
    await generate();
    const before = await list();
    const oats = before.items.find((i) => i.label === "Oats")!;
    const salt = before.items.find((i) => i.label === "Salt")!;
    await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { purchased: true, actualCostCents: 300 },
        updatedAt: "2099-01-01T00:00:00Z",
      },
      {
        id: salt.id,
        patch: { purchased: true },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    await send("POST", `${W}/items`, { label: "Candles", category: "others" });
    // The plan changes: recipe 1 (with the salt) leaves, oats drop to 120 g.
    db.$client.prepare("delete from meal_entry where recipe_id = 1").run();
    const preview = await send("GET", `${W}/preview`);
    expect(preview.status).toBe(200);
    expect(await preview.json()).toMatchObject({
      added: 0,
      changed: 1,
      removed: 0,
    });
    expect((await list()).items.find((i) => i.id === oats.id)?.quantity).toBe(
      oats.quantity,
    );
    const res = await generate("regenerate");
    expect(res.status).toBe(200);
    const after = await json<List>(res);
    expect(after.items.find((i) => i.label === "Oats")).toMatchObject({
      id: oats.id,
      quantity: 120,
      actualCostCents: 300,
    });
    expect(
      after.items.find((i) => i.label === "Oats")?.purchasedAt,
    ).not.toBeNull();
    expect(after.items.find((i) => i.label === "Salt")?.noLongerInPlan).toBe(
      true,
    );
    expect(after.items.some((i) => i.label === "Candles")).toBe(true);
  });

  it("regenerate drops an unticked item that left the plan", async () => {
    const { db, generate, list } = setup();
    await generate();
    db.$client.prepare("delete from meal_entry where recipe_id = 1").run();
    await generate("regenerate");
    expect((await list()).items.map((i) => i.label)).toEqual(["Oats"]);
  });

  it("regenerate on a week without a list creates it", async () => {
    const { generate } = setup();
    expect((await generate("regenerate")).status).toBe(200);
  });
});

describe("GET", () => {
  it("404 before generation", async () => {
    const { send } = setup();
    expect((await send("GET", W)).status).toBe(404);
  });
});

describe("GET / (every week's progress)", () => {
  it("counts what is bought, without what is at home or removed", async () => {
    const { send, generate } = setup();
    const progress = async () =>
      (await send("GET", "/api/shopping-lists")).json();
    expect(await progress()).toEqual([]);
    const { items } = await json<List>(await generate());
    expect(await progress()).toEqual([
      { isoWeek: "2026-W40", toBuy: 2, bought: 0 },
    ]);
    const updatedAt = "2099-01-01T00:00:00Z";
    await send("PATCH", `${W}/items`, [
      { id: items[0]!.id, patch: { purchased: true }, updatedAt },
      { id: items[1]!.id, patch: { atHome: true }, updatedAt },
    ]);
    expect(await progress()).toEqual([
      { isoWeek: "2026-W40", toBuy: 1, bought: 1 },
    ]);
  });
});

describe("POST /items", () => {
  it("201 adds a manual item without ingredient or cost", async () => {
    const { send, generate, list } = setup();
    await generate();
    const res = await send("POST", `${W}/items`, {
      label: "Candles",
      category: "others",
      quantity: 2,
      unit: "piece",
    });
    expect(res.status).toBe(201);
    expect(await json<Item>(res)).toMatchObject({
      ingredientId: null,
      label: "Candles",
      quantity: 2,
      estCostCents: null,
    });
    expect((await list()).items).toHaveLength(3);
  });

  it("400 for an empty label, 404 without a list", async () => {
    const { send, generate } = setup();
    expect(
      (await send("POST", `${W}/items`, { label: "x", category: "others" }))
        .status,
    ).toBe(404);
    await generate();
    expect(
      (await send("POST", `${W}/items`, { label: " ", category: "others" }))
        .status,
    ).toBe(400);
  });

  it("replays an offline addition without duplicating it", async () => {
    const { send, generate, list } = setup();
    await generate();
    const input = {
      label: "Paper towels",
      category: "others",
      clientId: "cfa0a6ce-1090-4ee1-8d16-64da86794cea",
    };
    const first = await send("POST", `${W}/items`, input);
    const replay = await send("POST", `${W}/items`, input);
    expect(first.status).toBe(201);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual(await first.json());
    expect(
      (await list()).items.filter((item) => item.label === input.label),
    ).toHaveLength(1);
  });
});

describe("PATCH /items (batch, last-write-wins)", () => {
  it("AC-9: ticks and stores the actual price; totals follow", async () => {
    const { send, generate, list } = setup();
    const { items } = await json<List>(await generate());
    const oats = items.find((i) => i.label === "Oats")!;
    const res = await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { purchased: true, actualCostCents: 300 },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    expect(res.status).toBe(200);
    const [resolved] = await json<Item[]>(res);
    expect(resolved).toMatchObject({
      actualCostCents: 300,
      updatedAt: "2099-01-01T00:00:00Z",
    });
    expect(resolved?.purchasedAt).toBe("2099-01-01T00:00:00Z");
    expect((await list()).actualCents).toBe(300);
  });

  it("AC-8: a stale updatedAt loses and the stored item is returned", async () => {
    const { send, generate, list } = setup();
    const { items } = await json<List>(await generate());
    const oats = items.find((i) => i.label === "Oats")!;
    await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { quantity: 200 },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    const res = await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { quantity: 5 },
        updatedAt: "2098-01-01T00:00:00Z",
      },
    ]);
    expect((await json<Item[]>(res))[0]?.quantity).toBe(200);
    expect((await list()).items.find((i) => i.id === oats.id)?.quantity).toBe(
      200,
    );
  });

  it("AC-7: resolves each item on its own; unticking clears purchasedAt; unknown ids are skipped", async () => {
    const { send, generate } = setup();
    const { items } = await json<List>(await generate());
    const [a, b] = items as [Item, Item];
    await send("PATCH", `${W}/items`, [
      {
        id: a.id,
        patch: { purchased: true },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    const res = await send("PATCH", `${W}/items`, [
      {
        id: a.id,
        patch: { purchased: false },
        updatedAt: "2099-06-01T00:00:00Z",
      },
      {
        id: b.id,
        patch: { purchased: true },
        updatedAt: "2000-01-01T00:00:00Z",
      },
      {
        id: 9999,
        patch: { purchased: true },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    const out = await json<Item[]>(res);
    expect(out.map((i) => [i.id, i.purchasedAt])).toEqual([
      [a.id, null],
      [b.id, null],
    ]);
  });

  it("400 for fractional cents or a missing updatedAt", async () => {
    const { send, generate } = setup();
    const { items } = await json<List>(await generate());
    const id = items[0]!.id;
    expect(
      (
        await send("PATCH", `${W}/items`, [
          { id, patch: { actualCostCents: 1.5 }, updatedAt: "x" },
        ])
      ).status,
    ).toBe(400);
    expect(
      (await send("PATCH", `${W}/items`, [{ id, patch: {} }])).status,
    ).toBe(400);
  });

  it("only touches items of that week's list", async () => {
    const { db, send, generate } = setup();
    await generate();
    db.insert(planWeek).values({ isoWeek: "2026-W41" }).run();
    db.$client
      .prepare(
        "insert into shopping_list (iso_week, generated_at) values ('2026-W41', 'x')",
      )
      .run();
    db.$client
      .prepare(
        "insert into shopping_item (list_id, label, category, updated_at) values (2, 'Other', 'others', 'x')",
      )
      .run();
    const res = await send("PATCH", `${W}/items`, [
      { id: 3, patch: { quantity: 9 }, updatedAt: "2099-01-01T00:00:00Z" },
    ]);
    expect(await json<Item[]>(res)).toEqual([]);
  });
});

describe("removing an item", () => {
  it("takes it out of the totals, and can be undone until the next generation", async () => {
    const { send, generate, list } = setup();
    const { items } = await json<List>(await generate());
    const oats = items.find((i) => i.label === "Oats")!;
    const remove = (removed: boolean, updatedAt: string) =>
      send("PATCH", `${W}/items`, [
        { id: oats.id, patch: { removed }, updatedAt },
      ]);
    await remove(true, "2099-01-01T00:00:00Z");
    expect((await list()).estimatedCents).toBe(0);
    await remove(false, "2099-01-02T00:00:00Z");
    expect((await list()).estimatedCents).toBe(120);
    await remove(true, "2099-01-03T00:00:00Z");
    await generate("regenerate"); // still planned: it comes back, as a new item
    const again = (await list()).items.filter((i) => i.label === "Oats");
    expect(again).toHaveLength(1);
    expect(again[0]!.id).not.toBe(oats.id);
  });
});

describe("the owner's decisions", () => {
  // Wednesday of W40: the list is this week's.
  const thisWeek = () => setup(() => new Date("2026-09-30T10:00:00"));
  const oatsOf = (list: List) => list.items.find((i) => i.label === "Oats")!;

  it("D1: an own quantity stays on top of the plan's after Regenerate", async () => {
    const { db, send, generate } = thisWeek();
    const oats = oatsOf(await json<List>(await generate()));
    await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { quantity: 480 },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    // 80 g more in the plan: 260 g + 300 g of the owner = 2 packs.
    db.$client
      .prepare("update meal_entry set servings = 2 where recipe_id = 2")
      .run();
    expect(
      oatsOf(await json<List>(await generate("regenerate"))),
    ).toMatchObject({
      quantity: 560,
      planQuantity: 260,
      estCostCents: 240,
    });
  });

  it("D3: a new price or quantity moves the estimate of this week", async () => {
    const { send, generate, list } = thisWeek();
    const oats = oatsOf(await json<List>(await generate()));
    await send("PATCH", "/api/ingredients/1", {
      priceCents: 200,
      pricePackQty: 500,
      pricePackUnit: "g",
    });
    expect(oatsOf(await list()).estCostCents).toBe(200);
    await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { quantity: 501 },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    expect(oatsOf(await list()).estCostCents).toBe(400);
  });

  it("D3: a past week doesn't move", async () => {
    const { send, generate, list } = setup(
      () => new Date("2026-10-07T10:00:00"),
    );
    const oats = oatsOf(await json<List>(await generate()));
    await send("PATCH", "/api/ingredients/1", {
      priceCents: 200,
      pricePackQty: 500,
      pricePackUnit: "g",
    });
    await send("PATCH", `${W}/items`, [
      {
        id: oats.id,
        patch: { quantity: 501 },
        updatedAt: "2099-01-01T00:00:00Z",
      },
    ]);
    expect(oatsOf(await list())).toMatchObject({
      quantity: 501,
      estCostCents: 120,
    });
  });

  it("D4: names the meals that changed since the list was built", async () => {
    const { db, generate, list } = thisWeek();
    await generate();
    expect(await list()).toMatchObject({ isStale: false, changedMeals: [] });
    db.$client.prepare("delete from meal_entry where recipe_id = 1").run();
    expect(await list()).toMatchObject({
      isStale: true,
      changedMeals: [
        {
          date: "2026-09-28",
          slot: "lunch",
          before: ["R1", "R2", "R3"],
          after: ["R2", "R3"],
        },
      ],
    });
    await generate("regenerate");
    expect(await list()).toMatchObject({ isStale: false, changedMeals: [] });
  });

  it("is stale too when a recipe asks for more", async () => {
    const { db, generate, list } = thisWeek();
    await generate();
    db.$client
      .prepare("update recipe_ingredient set quantity = 99 where recipe_id = 3")
      .run();
    expect(await list()).toMatchObject({ isStale: true, changedMeals: [] });
  });
});

it("gives each item its food and the planned meals that need it", async () => {
  const { generate } = setup();
  const { items } = await json<ShoppingList>(await generate());
  const salt = items.find((i) => i.label === "Salt")!;
  expect(salt.food).toMatchObject({ kcal100g: 1, priceCents: null });
  expect(salt.meals).toEqual([
    {
      date: "2026-09-28",
      slot: "lunch",
      recipe: {
        id: 1,
        name: "R1",
        drawing: null,
        mealType: "lunch",
        servings: 1,
      },
      servings: 1,
      quantity: 1,
      unit: "g",
    },
  ]);
});

it("keeps the price, the note and the packs of an own item, and edits them", async () => {
  const { send, generate, list } = setup();
  await generate();
  const input = {
    label: "Kitchen paper",
    category: "others",
    quantity: 1,
    unit: "pack",
    note: "The big pack",
    estCostCents: 289,
  };
  const { id } = await json<Item>(await send("POST", `${W}/items`, input));
  const own = async () => (await list()).items.find((i) => i.id === id);
  expect(await own()).toMatchObject(input);
  const patch = {
    label: "Paper",
    unit: "piece",
    note: null,
    estCostCents: 300,
  };
  await send("PATCH", `${W}/items`, [
    { id, patch, updatedAt: "2099-01-01T00:00:00Z" },
  ]);
  expect(await own()).toMatchObject(patch);
});

describe("DELETE /items/:id", () => {
  it("204 then 404", async () => {
    const { send, generate, list } = setup();
    const { items } = await json<List>(await generate());
    const id = items[0]!.id;
    expect((await send("DELETE", `${W}/items/${id}`)).status).toBe(204);
    expect((await send("DELETE", `${W}/items/${id}`)).status).toBe(404);
    expect((await list()).items).toHaveLength(1);
  });
});

describe("the stock (ADR-0021)", () => {
  // Wednesday of W40. The plan asks for 180 g of oats, in packs of 500 g, and 1 g of salt.
  const OATS = 1;
  const at = (now: string) => {
    const app = setup(() => new Date(now));
    const { db, send } = app;
    const stock = (grams?: number) =>
      send("PUT", "/api/fridge/stock", {
        ingredientIds: [OATS],
        stock: grams
          ? [{ ingredientId: OATS, place: "pantry", grams, useBy: null }]
          : [],
      });
    const inStock = () =>
      db.$client
        .prepare("select place, grams from stock where ingredient_id = 1")
        .all();
    let changes = 0;
    const patch = async (id: number, change: object) => {
      const updatedAt = new Date(Date.UTC(2099, 0, 1, 0, 0, changes++));
      const body = [{ id, patch: change, updatedAt }];
      return json<Item[]>(await send("PATCH", `${W}/items`, body));
    };
    const read = async () => json<ShoppingList>(await send("GET", W));
    const rule = (subtracts: boolean, inFull: number[] = []) =>
      send("PUT", `${W}/stock`, { subtracts, inFull });
    const eat = (recipeId: number) =>
      db.$client
        .prepare("update meal_entry set eaten_at = 'x' where recipe_id = ?")
        .run(recipeId);
    return { ...app, stock, inStock, patch, read, rule, eat };
  };
  const now = () => at("2026-09-30T10:00:00");
  const oatsOf = (list: ShoppingList) =>
    list.items.find((i) => i.label === "Oats");

  it("leaves out what is at home, and says what it saves", async () => {
    const { stock, send, generate, read } = now();
    await stock(100);
    const preview = await send("GET", `${W}/preview`);
    expect(await preview.json()).toMatchObject({
      estimatedCents: 120,
      savedCents: 0,
    });
    await generate();
    expect(oatsOf(await read())).toMatchObject({ quantity: 80 });
    await stock(200);
    expect(await (await send("GET", `${W}/preview`)).json()).toMatchObject({
      estimatedCents: 0,
      savedCents: 120,
    });
  });

  it("follows the stock and the eaten meals, without a warning", async () => {
    const { stock, generate, read, eat } = now();
    await generate();
    await stock(100);
    expect(await read()).toMatchObject({ isStale: false });
    expect(oatsOf(await read())).toMatchObject({
      quantity: 80,
      planQuantity: 80,
    });
    await stock(180);
    expect(oatsOf(await read())).toBeUndefined();
    await stock();
    eat(2); // its 80 g are eaten
    const list = await read();
    expect(list.isStale).toBe(false);
    expect(oatsOf(list)).toMatchObject({ quantity: 100 });
    expect(oatsOf(list)!.meals).toHaveLength(2);
  });

  it("keeps what is bought as it was bought", async () => {
    const { stock, generate, read, patch, eat } = now();
    const { items } = await json<List>(await generate());
    await patch(items[0]!.id, { purchased: true });
    await stock(100);
    eat(1);
    eat(2);
    eat(3);
    expect(oatsOf(await read())).toMatchObject({ quantity: 180 });
    expect(oatsOf(await read())!.noLongerInPlan).toBeUndefined();
  });

  it("doesn't touch a past week", async () => {
    const { stock, generate, read, eat } = at("2026-10-07T10:00:00");
    await stock(100);
    eat(1);
    await generate();
    const list = await read();
    expect(oatsOf(list)).toMatchObject({ quantity: 180 });
    expect(list.stock).toBeUndefined();
  });

  it("doesn't touch a list made before the stock existed, until it is asked", async () => {
    const { db, stock, generate, read, rule } = now();
    await generate();
    db.$client.prepare("update shopping_list set needs = null").run();
    await stock(100);
    expect(await read()).toMatchObject({ stock: { subtracts: false } });
    expect(oatsOf(await read())).toMatchObject({ quantity: 180 });
    await rule(true);
    expect(await read()).toMatchObject({ stock: { subtracts: true } });
    expect(oatsOf(await read())).toMatchObject({ quantity: 80 });
  });

  it("buys everything in full, or one food", async () => {
    const { stock, generate, read, rule } = now();
    await stock(100);
    await generate();
    const res = await rule(false);
    expect(res.status).toBe(200);
    expect(oatsOf(await json<ShoppingList>(res))).toMatchObject({
      quantity: 180,
    });
    expect(await read()).toMatchObject({
      stock: { subtracts: false, inFull: [] },
    });
    await rule(true, [OATS]);
    expect(oatsOf(await read())).toMatchObject({ quantity: 180 });
    await rule(true);
    expect(oatsOf(await read())).toMatchObject({ quantity: 80 });
  });

  it("puts what is at home in the stock, and takes it back", async () => {
    const { generate, inStock, patch, read } = now();
    const { items } = await json<List>(await generate());
    const { id } = items[0]!;
    await patch(id, { atHome: true });
    expect(inStock()).toEqual([{ place: "pantry", grams: 180 }]);
    expect(oatsOf(await read())).toMatchObject({ atHome: true, quantity: 180 });
    await patch(id, { purchased: true }); // so it wasn't at home
    expect(inStock()).toEqual([]);
    await patch(id, { atHome: true });
    await generate("regenerate"); // the stock covers it now
    expect(oatsOf(await read())).toBeUndefined();
  });

  it("puts a shop away, remembers it, and takes it back", async () => {
    const { generate, inStock, patch, read, send } = now();
    const { items } = await json<List>(await generate());
    const itemIds = items.map(({ id }) => id);
    await patch(itemIds[0]!, { purchased: true, actualCostCents: 130 });
    await patch(itemIds[1]!, { purchased: true });
    const shop = (isPutAway: boolean, grams: number) =>
      send("PUT", `${W}/shop`, {
        itemIds,
        isPutAway,
        inFull: [],
        change: {
          ingredientIds: [OATS],
          stock: grams
            ? [{ ingredientId: OATS, place: "pantry", grams, useBy: null }]
            : [],
        },
      });
    // The salt wasn't put in the stock: it is still to buy.
    const away = await json<ShoppingList>(await shop(true, 500));
    expect(away.items.map((i) => [i.label, i.purchasedAt])).toEqual([
      ["Salt", null],
    ]);
    expect(away.stock!.lastShop).toEqual({ items: 2, cents: 130 });
    expect(inStock()).toEqual([{ place: "pantry", grams: 500 }]);
    const [week] = await json<{ paid: number }[]>(
      await send("GET", "/api/spending"),
    );
    expect(week!.paid).toBe(130);

    await shop(false, 0);
    const back = await read();
    expect(back.items.map((i) => i.id)).toEqual(itemIds);
    expect(back.items.every((i) => i.purchasedAt)).toBe(true);
    expect(back.stock!.lastShop).toBeNull();
    expect(inStock()).toEqual([]);
  });

  it("refuses to put away an item that is not bought, and changes nothing", async () => {
    const { generate, inStock, send } = now();
    const { items } = await json<List>(await generate());
    const res = await send("PUT", `${W}/shop`, {
      itemIds: [items[0]!.id],
      isPutAway: true,
      inFull: [],
      change: {
        ingredientIds: [OATS],
        stock: [
          { ingredientId: OATS, place: "pantry", grams: 500, useBy: null },
        ],
      },
    });
    expect(res.status).toBe(409);
    expect(inStock()).toEqual([]);
  });

  it("shows what was put away once the week is over", async () => {
    const { db, generate, patch, send } = now();
    const { items } = await json<List>(await generate());
    await patch(items[0]!.id, { purchased: true });
    await send("PUT", `${W}/shop`, {
      itemIds: [items[0]!.id],
      isPutAway: true,
      inFull: [],
      change: null,
    });
    const later = createApp({
      db,
      version: "test",
      now: () => new Date("2026-10-07T10:00:00"),
    });
    const list = await json<ShoppingList>(await later.request(W));
    expect(list.items.filter((i) => i.purchasedAt)).toHaveLength(1);
  });
});
