import { isoWeekOf } from "@nutrigo/shared";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.ts";
import { ingredient, recipe, recipeIngredient } from "../db/schema.ts";
import { freshDb } from "../test-db.ts";

type Entry = {
  id: number;
  isoWeek: string;
  date: string;
  slot: string;
  recipeId: number;
  recipeName: string;
  kcalPerServing: number;
  servings: number;
  position: number;
  eatenServings: number | null;
  eatenAt: string | null;
};
type Plan = {
  isoWeek: string;
  days: { date: string; slots: Record<string, Entry[]> }[];
};
type ErrorBody = { error: { code: string; fields?: Record<string, string> } };
const json = <T>(res: Response) => res.json() as Promise<T>;

// Two recipes: Bowl = 100 kcal per serving, Soup = 50.
const setup = () => {
  const db = freshDb();
  // The clock is fixed to Wed 2026-09-30, 12:00 local.
  const app = createApp({
    db,
    version: "test",
    now: () => new Date(2026, 8, 30, 12, 0, 0),
  });
  db.insert(ingredient)
    .values({
      id: 1,
      name: "Rice",
      category: "grains",
      source: "manual",
      kcal100g: 200,
      carbs100g: 0,
      protein100g: 0,
      fat100g: 0,
      defaultUnit: "g",
      updatedAt: "x",
    })
    .run();
  for (const [id, name, grams] of [
    [1, "Bowl", 100],
    [2, "Soup", 50],
  ] as const) {
    db.insert(recipe)
      .values({ id, name, mealType: "lunch", servings: 2, updatedAt: "x" })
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
  }
  const send = (method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const add = async (over: Record<string, unknown> = {}) =>
    json<Entry>(
      await send("POST", "/api/plans/2026-W40/entries", {
        date: "2026-09-30",
        slot: "lunch",
        recipeId: 1,
        servings: 1,
        ...over,
      }),
    );
  const week = async (w = "2026-W40") =>
    json<Plan>(await send("GET", `/api/plans/${w}`));
  const lunch = async () =>
    (await week()).days[2]?.slots.lunch?.map((e) => e.id);
  return { db, send, add, week, lunch };
};

describe("GET /api/plans/:isoWeek", () => {
  it("returns 7 days Mon → Sun with 4 empty slots, without creating the week", async () => {
    const { db, week } = setup();
    const plan = await week();
    expect(plan.isoWeek).toBe("2026-W40");
    expect(plan.days.map((d) => d.date)).toEqual([
      "2026-09-28",
      "2026-09-29",
      "2026-09-30",
      "2026-10-01",
      "2026-10-02",
      "2026-10-03",
      "2026-10-04",
    ]);
    expect(plan.days[0]?.slots).toEqual({
      breakfast: [],
      lunch: [],
      snack: [],
      dinner: [],
    });
    expect(db.$client.prepare("select * from plan_week").all()).toEqual([]);
  });

  it("returns 400 for a bad week", async () => {
    const { send } = setup();
    for (const w of ["abc", "2027-W53", "2026-W00"]) {
      const res = await send("GET", `/api/plans/${w}`);
      expect(res.status).toBe(400);
      expect((await json<ErrorBody>(res)).error.code).toBe("VALIDATION_FAILED");
    }
  });

  it("SPEC-003 AC-9: stacks a slot's entries by position", async () => {
    const { add, week } = setup();
    const a = await add();
    const b = await add({ recipeId: 2 });
    const lunch = (await week()).days[2]?.slots.lunch;
    expect(lunch?.map((e) => e.id)).toEqual([a.id, b.id]);
    expect(lunch?.map((e) => e.position)).toEqual([0, 1]);
  });
});

describe("POST /api/plans/:isoWeek/entries", () => {
  it("SPEC-003 AC-3: creates the entry with the recipe name and kcal per serving", async () => {
    const { db, send } = setup();
    const res = await send("POST", "/api/plans/2026-W40/entries", {
      date: "2026-09-30",
      slot: "lunch",
      recipeId: 1,
      servings: 1.5,
    });
    expect(res.status).toBe(201);
    expect(await json(res)).toMatchObject({
      isoWeek: "2026-W40",
      date: "2026-09-30",
      slot: "lunch",
      recipeId: 1,
      recipeName: "Bowl",
      kcalPerServing: 100,
      servings: 1.5,
      position: 0,
    });
    expect(db.$client.prepare("select * from plan_week").all()).toEqual([
      { iso_week: "2026-W40" },
    ]);
  });

  it("returns 400 for a bad week, a date outside the week or a bad body", async () => {
    const { send } = setup();
    const ok = { date: "2026-09-30", slot: "lunch", recipeId: 1, servings: 1 };
    expect((await send("POST", "/api/plans/abc/entries", ok)).status).toBe(400);
    const outside = await send("POST", "/api/plans/2026-W40/entries", {
      ...ok,
      date: "2026-10-05",
    });
    expect(outside.status).toBe(400);
    expect((await json<ErrorBody>(outside)).error.fields).toHaveProperty(
      "date",
    );
    for (const bad of [{ servings: 0 }, { slot: "brunch" }, { date: "nope" }])
      expect(
        (await send("POST", "/api/plans/2026-W40/entries", { ...ok, ...bad }))
          .status,
      ).toBe(400);
  });

  it("returns 404 for an unknown recipe and creates nothing", async () => {
    const { db, send } = setup();
    const res = await send("POST", "/api/plans/2026-W40/entries", {
      date: "2026-09-30",
      slot: "lunch",
      recipeId: 99,
      servings: 1,
    });
    expect(res.status).toBe(404);
    expect(db.$client.prepare("select * from meal_entry").all()).toEqual([]);
  });
});

describe("PATCH /api/plans/:isoWeek/entries/:id", () => {
  it("SPEC-003 AC-4: changes the servings", async () => {
    const { send, add } = setup();
    const { id } = await add();
    const res = await send("PATCH", `/api/plans/2026-W40/entries/${id}`, {
      servings: 2,
    });
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ id, servings: 2 });
  });

  it("SPEC-003 AC-5: moves to another day and slot, at the end of it", async () => {
    const { send, add, week } = setup();
    const existing = await add({ date: "2026-10-01", slot: "dinner" });
    const { id } = await add();
    const res = await send("PATCH", `/api/plans/2026-W40/entries/${id}`, {
      date: "2026-10-01",
      slot: "dinner",
    });
    expect(await json(res)).toMatchObject({
      date: "2026-10-01",
      slot: "dinner",
      position: 1,
    });
    const plan = await week();
    expect(plan.days[2]?.slots.lunch).toEqual([]);
    expect(plan.days[3]?.slots.dinner?.map((e) => e.id)).toEqual([
      existing.id,
      id,
    ]);
  });

  it("reorders inside a slot with position", async () => {
    const { send, add, lunch } = setup();
    const a = await add();
    const b = await add({ recipeId: 2 });
    const c = await add();
    await send("PATCH", `/api/plans/2026-W40/entries/${c.id}`, { position: 0 });
    expect(await lunch()).toEqual([c.id, a.id, b.id]);
  });

  it("returns 400 for a date outside the week or a bad body", async () => {
    const { send, add } = setup();
    const { id } = await add();
    for (const bad of [{ date: "2026-10-05" }, { servings: -1 }, { slot: "x" }])
      expect(
        (await send("PATCH", `/api/plans/2026-W40/entries/${id}`, bad)).status,
      ).toBe(400);
  });

  it("returns 404 for an unknown entry, another week's entry or a bad id", async () => {
    const { send, add } = setup();
    const { id } = await add();
    expect(
      (await send("PATCH", "/api/plans/2026-W40/entries/999", {})).status,
    ).toBe(404);
    expect(
      (await send("PATCH", `/api/plans/2026-W41/entries/${id}`, {})).status,
    ).toBe(404);
    expect(
      (await send("PATCH", "/api/plans/2026-W40/entries/abc", {})).status,
    ).toBe(404);
  });
});

describe("DELETE /api/plans/:isoWeek/entries/:id", () => {
  it("SPEC-003 AC-6: removes the entry, then 404s", async () => {
    const { send, add, lunch } = setup();
    const { id } = await add();
    expect(
      (await send("DELETE", `/api/plans/2026-W40/entries/${id}`)).status,
    ).toBe(204);
    expect(await lunch()).toEqual([]);
    expect(
      (await send("DELETE", `/api/plans/2026-W40/entries/${id}`)).status,
    ).toBe(404);
  });

  it("does not delete another week's entry", async () => {
    const { send, add, lunch } = setup();
    const { id } = await add();
    expect(
      (await send("DELETE", `/api/plans/2026-W41/entries/${id}`)).status,
    ).toBe(404);
    expect(await lunch()).toEqual([id]);
  });
});

describe("POST /api/plans/:isoWeek/copy-from/:otherWeek", () => {
  const copy = (
    send: ReturnType<typeof setup>["send"],
    mode: unknown = "merge",
    to = "2026-W41",
    from = "2026-W40",
  ) => send("POST", `/api/plans/${to}/copy-from/${from}`, { mode });
  const seed = async (add: ReturnType<typeof setup>["add"]) => {
    await add();
    await add({ recipeId: 2, servings: 2 });
    await add({ date: "2026-10-04", slot: "dinner" });
  };

  it("SPEC-003 AC-7: copies into an empty week, same weekday and slot", async () => {
    const { send, add, week } = setup();
    await seed(add);
    const res = await copy(send);
    expect(res.status).toBe(200);
    const plan = await json<Plan>(res);
    expect(plan.isoWeek).toBe("2026-W41");
    const lunch = plan.days[2]?.slots.lunch;
    expect(lunch?.map((e) => [e.date, e.recipeName, e.servings])).toEqual([
      ["2026-10-07", "Bowl", 1],
      ["2026-10-07", "Soup", 2],
    ]);
    expect(plan.days[6]?.slots.dinner).toHaveLength(1);
    expect((await week("2026-W40")).days[2]?.slots.lunch).toHaveLength(2);
  });

  it("SPEC-003 AC-8: merge keeps the target's meals and appends", async () => {
    const { send, add } = setup();
    await seed(add);
    await send("POST", "/api/plans/2026-W41/entries", {
      date: "2026-10-07",
      slot: "lunch",
      recipeId: 2,
      servings: 3,
    });
    const plan = await json<Plan>(await copy(send, "merge"));
    const lunch = plan.days[2]?.slots.lunch;
    expect(lunch?.map((e) => e.servings)).toEqual([3, 1, 2]);
    expect(lunch?.map((e) => e.position)).toEqual([0, 1, 2]);
  });

  it("replace deletes the target's meals first", async () => {
    const { send, add } = setup();
    await seed(add);
    await send("POST", "/api/plans/2026-W41/entries", {
      date: "2026-10-05",
      slot: "snack",
      recipeId: 1,
      servings: 1,
    });
    const plan = await json<Plan>(await copy(send, "replace"));
    expect(plan.days[0]?.slots.snack).toEqual([]);
    expect(plan.days[2]?.slots.lunch).toHaveLength(2);
  });

  it("a failed replace leaves the target unchanged", async () => {
    const { db, send, add, week } = setup();
    await seed(add);
    await send("POST", "/api/plans/2026-W41/entries", {
      date: "2026-10-05",
      slot: "snack",
      recipeId: 1,
      servings: 1,
    });
    db.$client.exec(`create trigger boom before insert on meal_entry
      when new.slot = 'dinner' begin select raise(abort, 'boom'); end`);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await copy(send, "replace")).status).toBe(500);
    spy.mockRestore();
    const plan = await week("2026-W41");
    expect(plan.days[0]?.slots.snack).toHaveLength(1);
    expect(plan.days[2]?.slots.lunch).toEqual([]);
  });

  it("returns 400 for a bad week, a bad mode or the same week", async () => {
    const { send, add } = setup();
    await seed(add);
    expect((await copy(send, "merge", "abc")).status).toBe(400);
    expect((await copy(send, "merge", "2026-W41", "2027-W53")).status).toBe(
      400,
    );
    expect((await copy(send, "swap")).status).toBe(400);
    expect((await copy(send, "merge", "2026-W40")).status).toBe(400);
  });

  it("returns 404 when the source week has no meals", async () => {
    const { send } = setup();
    expect((await copy(send, "merge", "2026-W41", "2026-W39")).status).toBe(
      404,
    );
  });
});

describe("eaten (SPEC-004 §5)", () => {
  const eaten = (id: number, w = "2026-W40") =>
    `/api/plans/${w}/entries/${id}/eaten`;

  it("ticks with the planned servings and exposes it in the plan", async () => {
    const { send, add, week } = setup();
    const e = await add({ servings: 2 });
    const res = await send("POST", eaten(e.id));
    expect(res.status).toBe(200);
    const ticked = await json<Entry>(res);
    expect(ticked).toMatchObject({
      id: e.id,
      eatenServings: 2,
      recipeName: "Bowl",
    });
    expect(ticked.eatenAt).toBe(new Date(2026, 8, 30, 12).toISOString());
    expect((await week()).days[2]?.slots.lunch?.[0]?.eatenServings).toBe(2);
  });

  it("ticks with custom servings, and ticking again overwrites", async () => {
    const { send, add } = setup();
    const e = await add();
    await send("POST", eaten(e.id), { servings: 1.5 });
    const res = await send("POST", eaten(e.id), { servings: 3 });
    expect((await json<Entry>(res)).eatenServings).toBe(3);
  });

  it("allows a past day", async () => {
    const { send, add } = setup();
    const e = await add({ date: "2026-09-29" });
    expect((await send("POST", eaten(e.id))).status).toBe(200);
  });

  it("unticks: both columns go back to null", async () => {
    const { send, add } = setup();
    const e = await add();
    await send("POST", eaten(e.id));
    const res = await send("DELETE", eaten(e.id));
    expect(res.status).toBe(200);
    expect(await json<Entry>(res)).toMatchObject({
      eatenServings: null,
      eatenAt: null,
    });
  });

  it("404s on an unknown entry, a wrong week and a non-numeric id", async () => {
    const { send, add } = setup();
    const e = await add();
    for (const method of ["POST", "DELETE"]) {
      expect((await send(method, eaten(999))).status).toBe(404);
      expect((await send(method, eaten(e.id, "2026-W41"))).status).toBe(404);
      expect(
        (await send(method, "/api/plans/2026-W40/entries/x/eaten")).status,
      ).toBe(404);
    }
  });

  it("400s on bad servings and a bad week", async () => {
    const { send, add } = setup();
    const e = await add();
    for (const servings of [0, 0.4, 0.75, 20.5, -1, "2"])
      expect((await send("POST", eaten(e.id), { servings })).status).toBe(400);
    expect((await send("POST", eaten(e.id, "nope"))).status).toBe(400);
    expect((await send("DELETE", eaten(e.id, "nope"))).status).toBe(400);
  });

  it("400s on a day after today and leaves the entry untouched", async () => {
    const { send, add, week } = setup();
    const e = await add({ date: "2026-10-01" });
    const res = await send("POST", eaten(e.id));
    expect(res.status).toBe(400);
    expect((await json<ErrorBody>(res)).error.code).toBe("VALIDATION_FAILED");
    expect((await week()).days[3]?.slots.lunch?.[0]?.eatenAt).toBeNull();
  });
});

describe("entry nutrition", () => {
  it("gives the macros per serving of a recipe, or per gram of a food with its category", async () => {
    const { db, add } = setup();
    db.update(ingredient)
      .set({ carbs100g: 40, protein100g: 8, fat100g: 2 })
      .run();
    // Bowl: 100 g of rice for 2 servings.
    expect(await add({ recipeId: 1 })).toMatchObject({
      nutrition: { kcal: 100, carbs: 20, protein: 4, fat: 1 },
      category: null,
    });
    expect(
      await add({
        recipeId: undefined,
        ingredientId: 1,
        quantity: 150,
        servings: undefined,
      }),
    ).toMatchObject({
      nutrition: { kcal: 2, carbs: 0.4, protein: 0.08, fat: 0.02 },
      category: "grains",
    });
  });
});

describe("PUT /api/plans/:isoWeek/days/:date", () => {
  const DAY = "/api/plans/2026-W40/days/2026-09-28";
  const day = async (send: ReturnType<typeof setup>["send"]) =>
    Object.values(
      (await json<Plan>(await send("GET", "/api/plans/2026-W40"))).days[0]!
        .slots,
    ).flat();

  it("puts a day back as it was: same entries, order and eaten state", async () => {
    const { send, add } = setup();
    const at = { date: "2026-09-28", slot: "lunch" };
    const first = await add(at);
    await add({ ...at, recipeId: 2 });
    await send("POST", `/api/plans/2026-W40/entries/${first.id}/eaten`, {
      servings: 1.5,
    });
    const before = await day(send);

    await send("DELETE", `/api/plans/2026-W40/entries/${first.id}`);
    await add({ ...at, slot: "dinner" });
    const res = await send("PUT", DAY, before);
    expect(res.status).toBe(200);
    expect(await day(send)).toEqual(before);
  });

  it("empties the day with an empty list, and leaves the other days", async () => {
    const { send, add } = setup();
    await add({ date: "2026-09-28" });
    await add({ date: "2026-09-29" });
    const res = await send("PUT", DAY, []);
    const { days } = await json<Plan>(res);
    expect(days.map((d) => Object.values(d.slots).flat().length)).toEqual([
      0, 1, 0, 0, 0, 0, 0,
    ]);
  });

  it("refuses a day outside the week, a bad body or a deleted food, and changes nothing", async () => {
    const { send, add } = setup();
    await add({ date: "2026-09-28" });
    const before = await day(send);
    const outside = "/api/plans/2026-W40/days/2026-10-05";
    expect((await send("PUT", outside, before)).status).toBe(400);
    expect((await send("PUT", DAY, [{ id: 1 }])).status).toBe(400);
    const gone = [{ ...before[0], recipeId: 999 }];
    expect((await send("PUT", DAY, gone)).status).toBe(404);
    expect(await day(send)).toEqual(before);
  });
});

describe("POST /api/plans/changes", () => {
  const food = { slot: "lunch", recipeId: 1, servings: 1 };

  it("adds, replaces and removes entries in any week, and Undo puts them back", async () => {
    const { add, send, week } = setup();
    const kept = await add();
    const gone = await add({ recipeId: 2 });
    const before = await week();

    const res = await send("POST", "/api/plans/changes", {
      put: [
        { ...kept, slot: "dinner", servings: 3 },
        { ...food, date: "2026-10-07" },
        { ...food, date: kept.date, position: 0, eatenAt: "x" },
      ],
      remove: [gone.id],
    });
    expect(res.status).toBe(200);
    const { added } = await json<{ added: number[] }>(res);
    expect(added).toHaveLength(2);
    const day = (await week()).days.find((d) => d.date === kept.date)!;
    expect(day.slots.dinner).toMatchObject([{ id: kept.id, servings: 3 }]);
    expect(day.slots.lunch).toMatchObject([{ id: added[1], eatenAt: "x" }]);
    const next = await week("2026-W41");
    expect(next.days[2]!.slots.lunch).toMatchObject([
      { id: added[0], isoWeek: "2026-W41", position: 0 },
    ]);

    await send("POST", "/api/plans/changes", {
      put: [kept, gone],
      remove: added,
    });
    expect(await week()).toEqual(before);
  });

  it("puts an entry without position last in its meal", async () => {
    const { add, send, week } = setup();
    const { date } = await add();
    await send("POST", "/api/plans/changes", {
      put: [
        { ...food, date, recipeId: 2 },
        { ...food, date },
      ],
      remove: [],
    });
    const day = (await week()).days.find((d) => d.date === date)!;
    expect(day.slots.lunch!.map((e) => [e.recipeId, e.position])).toEqual([
      [1, 0],
      [2, 1],
      [1, 2],
    ]);
  });

  it("refuses an unknown food, a new meal of an archived recipe, or one eaten on a day to come", async () => {
    const { db, add, send, week } = setup();
    const kept = await add();
    const before = await week();
    const change = async (entry: object) =>
      (
        await send("POST", "/api/plans/changes", {
          put: [entry],
          remove: [kept.id],
        })
      ).status;
    expect(await change({ ...food, date: kept.date, recipeId: 9 })).toBe(404);
    expect(await change({ ...food, date: "2026-10-01", eatenAt: "x" })).toBe(
      400,
    );
    expect(await change({ ...food, date: kept.date, ingredientId: 1 })).toBe(
      400,
    );
    expect(await week()).toEqual(before);

    db.update(recipe).set({ archivedAt: "x" }).run();
    expect(await change({ ...food, date: kept.date })).toBe(404);
    expect(await change({ ...kept, servings: 2 })).toBe(200);
  });
});

describe("POST /api/plans/:isoWeek/copy-meal", () => {
  const copy = (
    send: ReturnType<typeof setup>["send"],
    body: object,
    week = "2026-W40",
  ) => send("POST", `/api/plans/${week}/copy-meal`, body);

  it("copies one meal as it was eaten, across weeks, and marks it eaten", async () => {
    const { send, add } = setup();
    // Sunday of the week before.
    const from = "2026-09-27";
    const sunday = "/api/plans/2026-W39/entries";
    const bowl = await json<Entry>(
      await send("POST", sunday, {
        date: from,
        slot: "lunch",
        recipeId: 1,
        servings: 1,
      }),
    );
    await send("POST", `${sunday}/${bowl.id}/eaten`, { servings: 1.5 });
    await send("POST", sunday, {
      date: from,
      slot: "lunch",
      ingredientId: 1,
      quantity: 80,
    });
    await send("POST", sunday, {
      date: from,
      slot: "dinner",
      recipeId: 2,
      servings: 1,
    });
    await add({ date: "2026-09-28" });

    const res = await copy(send, { from, date: "2026-09-28", slot: "lunch" });
    expect(res.status).toBe(200);
    const lunch = (await json<Plan>(res)).days[0]!.slots.lunch!;
    expect(
      lunch.map((e) => [e.recipeName, e.servings, e.eatenServings, e.position]),
    ).toEqual([
      ["Bowl", 1, null, 0],
      ["Bowl", 1.5, 1.5, 1],
      ["Rice", 80, 80, 2],
    ]);
  });

  it("leaves the copy planned on a day to come", async () => {
    const { send, add } = setup();
    await add();
    const res = await copy(send, {
      from: "2026-09-30",
      date: "2026-10-01",
      slot: "lunch",
    });
    const copied = (await json<Plan>(res)).days[3]!.slots.lunch!;
    expect(copied.map((e) => e.eatenAt)).toEqual([null]);
  });

  it("refuses a day outside the week, and an empty or archived meal", async () => {
    const { db, send, add } = setup();
    await add();
    const from = "2026-09-30";
    const outside = { from, date: "2026-10-05", slot: "lunch" };
    expect((await copy(send, outside)).status).toBe(400);
    const empty = { from, date: "2026-10-01", slot: "dinner" };
    expect((await copy(send, empty)).status).toBe(404);
    db.update(recipe).set({ archivedAt: "x" }).run();
    const archived = { from, date: "2026-10-01", slot: "lunch" };
    expect((await copy(send, archived)).status).toBe(404);
  });
});

describe("GET /api/plans/frequent", () => {
  it("lists what was eaten in the last 4 weeks, most used first, as last eaten", async () => {
    const { db, send } = setup();
    const eat = (date: string, food: object) =>
      send("POST", `/api/plans/${isoWeekOf(date)}/entries`, {
        date,
        slot: "lunch",
        logged: true,
        ...food,
      });
    const rice = (quantity: number) => ({ ingredientId: 1, quantity });
    const bowl = { recipeId: 1, servings: 1 };
    const soup = { recipeId: 2, servings: 1 };
    // 28 days back from 30 Sep: 3 Sep counts, 2 Sep doesn't.
    for (const date of ["2026-08-31", "2026-09-01", "2026-09-02"])
      await eat(date, bowl);
    await eat("2026-09-03", bowl);
    await eat("2026-09-29", rice(120));
    await eat("2026-09-10", rice(80));
    await eat("2026-09-11", soup);
    await send("POST", "/api/plans/2026-W40/entries", {
      date: "2026-09-30",
      slot: "dinner",
      ...bowl,
    }); // planned only

    const frequent = async () =>
      (
        await json<Entry[]>(
          await send("GET", "/api/plans/frequent?date=2026-09-30"),
        )
      ).map((e) => [e.recipeName, e.servings]);
    expect(await frequent()).toEqual([
      ["Rice", 120],
      ["Soup", 1],
      ["Bowl", 1],
    ]);
    db.update(recipe).set({ archivedAt: "x" }).run();
    expect(await frequent()).toEqual([["Rice", 120]]);
  });

  it("refuses a bad date", async () => {
    const { send } = setup();
    expect((await send("GET", "/api/plans/frequent?date=x")).status).toBe(400);
  });
});
