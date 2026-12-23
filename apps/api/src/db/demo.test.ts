import {
  coverage,
  type FridgeWeek,
  type Plan,
  type RecipeSummary,
  type ShoppingList,
  type SpendWeek,
  type SuggestedMeal,
} from "@nutrigo/shared";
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
  expect(recipes.find((r) => r.name === "Shakshuka")!.drawing).toBe(
    "pan tomato yolk herb",
  );
  expect(recipes.find((r) => r.name === "Shakshuka")).toMatchObject({
    mealTypes: ["breakfast", "lunch", "dinner"],
    isVeggie: true,
    lastCooked: "2026-10-11",
  });
  expect(kcal("Bœuf bourguignon")).toBe(505);
  expect(kcal("Bol skyr, avoine & myrtilles")).toBe(340);

  expect(await get("/api/ingredients")).toHaveLength(62);

  // groceries.html: 12 items for 31,78 €, once the stock is subtracted
  const list = await get<ShoppingList>("/api/shopping-lists/2026-W43");
  expect(list).toMatchObject({
    estimatedCents: 3178,
    isStale: false,
    stock: { subtracts: true, inFull: [], lastShop: null },
  });
  expect(list.items).toHaveLength(12);
  const weeks = await get<SpendWeek[]>("/api/spending");
  expect(weeks.map(({ kcal }) => Math.round(kcal))).toEqual([
    14980, 15620, 14410, 15890, 14385, 14385, 14385, 1327,
  ]);
  expect(weeks.at(-1)).toMatchObject({
    estimate: 3178,
    paid: 0,
    unpaid: 3178,
    estimateOfPaid: 0,
    inProgress: true,
  });

  // plan.html: 3 gaps from today on
  const gaps = await get<SuggestedMeal[]>("/api/plans/2026-W43/suggestions");
  expect(gaps.map((gap) => `${gap.date} ${gap.slot}`)).toEqual([
    "2026-10-23 snack",
    "2026-10-24 snack",
    "2026-10-25 breakfast",
  ]);
  const plan = await get<Plan>("/api/plans/2026-W43");
  expect(plan.days[0]!.slots.breakfast[0]!.drawing).toBe(
    "jar cream grain yolk",
  );

  // fridge.html: 19 of 31 covered, 12 items for 31,78 €, 64,97 € saved, 185,45 € in all
  const { foods, stock, meals } = await get<FridgeWeek>("/api/fridge/2026-W43");
  expect(stock).toHaveLength(30);
  const { needs, cost: budget } = coverage(meals, stock, foods);
  const needed = needs.filter((need) => need.needed);
  expect(needed).toHaveLength(31);
  expect(needed.filter((need) => need.toBuy)).toHaveLength(12);
  expect(budget).toEqual({ left: 3178, saved: 6497, whole: 18545 });
});
