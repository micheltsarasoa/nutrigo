import {
  addStock,
  apiError,
  type FridgeMeal,
  type FridgeWeek,
  IsoWeek,
  MealType,
  Place,
  StockChange,
  type StockItem,
  takeStock,
} from "@nutrigo/shared";
import { asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { ingredient, mealEntry, stock, stockUse } from "../db/schema.ts";
import { notFound, parseBody } from "./http.ts";
import { gramsByMeal } from "./planned-items.ts";

type Entry = typeof mealEntry.$inferSelect;

const orderOf = ({ ingredientId, place }: StockItem) =>
  ingredientId * 10 + Place.options.indexOf(place);
export const readStock = (db: Db): StockItem[] =>
  db
    .select()
    .from(stock)
    .all()
    .sort((a, b) => orderOf(a) - orderOf(b));

/** All there is now of some foods. False when one of them doesn't exist: nothing changes. */
export function changeStock(
  db: Db,
  { ingredientIds, stock: items }: StockChange,
) {
  const ids = [...new Set(ingredientIds)];
  const known = db
    .select({ id: ingredient.id })
    .from(ingredient)
    .where(inArray(ingredient.id, ids))
    .all();
  if (known.length < ids.length) return false;
  db.delete(stock).where(inArray(stock.ingredientId, ids)).run();
  if (items.length) db.insert(stock).values(items).run();
  return true;
}

export function writeStock(db: Db, items: StockItem[]) {
  db.delete(stock).run();
  if (items.length) db.insert(stock).values(items).run();
}

/** Planned meals, with what each one needs in grams. For a meal already eaten: what was eaten. */
function fridgeMeals(db: Db, entries: Entry[]): FridgeMeal[] {
  const meals = entries.map((entry) => ({
    ...entry,
    servings: (entry.eatenAt && entry.eatenServings) || entry.servings,
  }));
  const needs = gramsByMeal(db, meals);
  return meals.map(({ id, date, slot, servings, eatenAt }, i) => ({
    id,
    date,
    slot,
    servings,
    isEaten: eatenAt !== null,
    ...needs[i]!,
  }));
}

/**
 * Changes the plan and keeps the stock in step, in one transaction. A meal that is now eaten takes
 * its food out; a meal that no longer is, or not in the same amount, first puts back what it took.
 */
export function withStock<T>(db: Db, change: (tx: Tx) => T): T {
  const eaten = () =>
    new Map(
      db
        .select()
        .from(mealEntry)
        .where(isNotNull(mealEntry.eatenAt))
        .all()
        .map((entry) => [entry.id, entry]),
    );
  const isSame = (a: Entry | undefined, b: Entry | undefined) =>
    a?.recipeId === b?.recipeId &&
    a?.ingredientId === b?.ingredientId &&
    a?.eatenServings === b?.eatenServings;

  return db.transaction((tx) => {
    const before = eaten();
    const result = change(tx);
    const after = eaten();
    const changed = [...new Set([...before.keys(), ...after.keys()])].filter(
      (id) => !isSame(before.get(id), after.get(id)),
    );
    if (!changed.length) return result;

    const old = inArray(stockUse.mealEntryId, changed);
    let items = db
      .select()
      .from(stockUse)
      .where(old)
      .all()
      .map(({ ingredientId, place, grams, useBy }) => ({
        ingredientId,
        place,
        grams,
        useBy,
      }))
      .reduce(addStock, readStock(db));
    db.delete(stockUse).where(old).run();

    const nowEaten = changed.flatMap((id) => after.get(id) ?? []);
    for (const { id, foods } of fridgeMeals(db, nowEaten)) {
      const { stock: left, taken } = takeStock(items, foods);
      items = left;
      if (taken.length)
        db.insert(stockUse)
          .values(taken.map((item) => ({ ...item, mealEntryId: id })))
          .run();
    }
    writeStock(db, items);
    return result;
  });
}
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function fridgeRoutes(db: Db) {
  const badWeek = apiError("VALIDATION_FAILED", "Invalid ISO week", {
    isoWeek: "Invalid ISO week",
  });

  return new Hono()
    .get("/:isoWeek", (c) => {
      const week = IsoWeek.safeParse(c.req.param("isoWeek"));
      if (!week.success) return c.json(badWeek, 400);
      const entries = db
        .select()
        .from(mealEntry)
        .where(eq(mealEntry.isoWeek, week.data))
        .orderBy(
          asc(mealEntry.date),
          asc(mealEntry.position),
          asc(mealEntry.id),
        )
        .all()
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            MealType.options.indexOf(a.slot) - MealType.options.indexOf(b.slot),
        );
      const items = readStock(db);
      const meals = fridgeMeals(db, entries);
      const used = [...items, ...meals.flatMap(({ foods }) => foods)];
      const foods = db
        .select()
        .from(ingredient)
        .where(
          or(
            isNull(ingredient.archivedAt),
            inArray(
              ingredient.id,
              used.map(({ ingredientId }) => ingredientId),
            ),
          ),
        )
        .orderBy(sql`${ingredient.name} collate nocase`)
        .all();
      return c.json({ foods, stock: items, meals } satisfies FridgeWeek);
    })
    .put("/stock", async (c) => {
      const body = await parseBody(c, StockChange);
      if ("error" in body) return body.error;
      return db.transaction(() =>
        changeStock(db, body.data)
          ? c.body(null, 204)
          : notFound(c, "Ingredient"),
      );
    });
}
