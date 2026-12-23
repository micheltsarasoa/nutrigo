import type { SpendWeek } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { planWeek } from "../db/schema.ts";
import { freshDb } from "../test-db.ts";

// The Friday of W40.
const setup = (now = () => new Date("2026-10-02T12:00:00")) => {
  const db = freshDb();
  const app = createApp({ db, version: "test", now });
  // [week, category, est, actual]
  const rows: [string, string, number | null, number | null][] = [
    ["2026-W38", "grains", 100, null],
    ["2026-W39", "grains", 200, 300],
    ["2026-W39", "dairy", 50, null],
    ["2026-W39", "others", null, null],
    ["2026-W40", "dairy", 400, 350],
  ];
  const lists = new Map<string, number>();
  for (const [week, category, est, actual] of rows) {
    if (!lists.has(week)) {
      db.insert(planWeek).values({ isoWeek: week }).run();
      lists.set(
        week,
        db.$client
          .prepare(
            "insert into shopping_list (iso_week, generated_at) values (?, 'x')",
          )
          .run(week).lastInsertRowid as number,
      );
    }
    db.$client
      .prepare(
        "insert into shopping_item (list_id, label, category, est_cost_cents, actual_cost_cents, updated_at) values (?, 'i', ?, ?, ?, 'x')",
      )
      .run(lists.get(week), category, est, actual);
  }
  const get = (q = "") => app.request(`/api/spending${q}`);
  const weeks = async (q = "") => (await get(q)).json() as Promise<SpendWeek[]>;
  return { db, get, weeks };
};

describe("GET /api/spending", () => {
  it("AC-10: paid, to pay and estimated per week, oldest first", async () => {
    expect(await setup().weeks()).toMatchObject([
      // Not bought in a past week: nothing to pay any more.
      { isoWeek: "2026-W38", estimate: 100, paid: 0, unpaid: 0 },
      { isoWeek: "2026-W39", estimate: 250, paid: 300, estimateOfPaid: 200 },
      { isoWeek: "2026-W40", estimate: 400, paid: 350, inProgress: true },
    ]);
  });

  it("splits by category what was paid, or else estimated", async () => {
    const [, w39] = await setup().weeks();
    expect(w39!.byCategory).toEqual({
      grains: 300,
      dairy: 50,
      veggies: 0,
      fruits: 0,
      protein: 0,
      others: 0,
    });
  });

  it("leaves out the cost of what is at home, not its kcal", async () => {
    const { db, weeks } = setup();
    db.$client.exec(`
      insert into ingredient (id, name, category, source, kcal_100g, carbs_100g, protein_100g, fat_100g, default_unit, updated_at)
        values (1, 'Oats', 'grains', 'manual', 370, 60, 13, 7, 'g', 'x');
      insert into shopping_item (list_id, ingredient_id, label, category, quantity, unit, est_cost_cents, at_home, updated_at)
        values (3, 1, 'Oats', 'grains', 200, 'g', 120, 1, 'x')`);
    expect((await weeks()).at(-1)).toMatchObject({
      estimate: 400,
      kcal: 740,
      protein: 26,
    });
  });

  it("keeps only the last weeks, up to this one", async () => {
    const names = (all: SpendWeek[]) => all.map((week) => week.isoWeek);
    expect(names(await setup().weeks("?weeks=2"))).toEqual([
      "2026-W39",
      "2026-W40",
    ]);
    const lastWeek = setup(() => new Date("2026-09-25T12:00:00"));
    expect(names(await lastWeek.weeks())).toEqual(["2026-W38", "2026-W39"]);
  });

  it("is empty without lists", async () => {
    const app = createApp({ db: freshDb(), version: "test" });
    expect(await (await app.request("/api/spending")).json()).toEqual([]);
  });

  it("400 for weeks outside 1 to 52", async () => {
    const { get } = setup();
    for (const q of ["?weeks=0", "?weeks=53", "?weeks=x", "?weeks=1.5"])
      expect((await get(q)).status).toBe(400);
  });
});
