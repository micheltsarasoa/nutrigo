import {
  CopyMealInput,
  DayEntries,
  EatenInput,
  IsoWeek,
  MealEntryInput,
  MealEntryPatch,
  PlanChange,
  IsoDate,
  apiError,
  isoWeekOf,
  mealReference,
  nutritionPerGram,
  suggestMeals,
  weekDays,
  type MealEntry,
} from "@nutrigo/shared";
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  max,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { Hono, type Context } from "hono";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  mealEntry,
  planWeek,
  recipe,
  targets,
} from "../db/schema.ts";
import { withStock } from "./fridge.ts";
import { loadRecipes } from "./recipes.ts";
import { idParam, notFound, parseBody } from "./http.ts";

const SLOTS = ["breakfast", "lunch", "snack", "dinner"] as const;
const bad = (c: Context, field: string, message: string) =>
  c.json(apiError("VALIDATION_FAILED", message, { [field]: message }), 400);

// SPEC-003 §5. Each entry carries its recipe's name and kcal per serving, so the grid needs no second fetch.
const NOTHING = { kcal: 0, carbs: 0, protein: 0, fat: 0 };

export function planRoutes(db: Db, now: () => Date = () => new Date()) {
  const entries = (where: SQL): MealEntry[] => {
    const rows = db
      .select()
      .from(mealEntry)
      .where(where)
      .orderBy(asc(mealEntry.position), asc(mealEntry.id))
      .all();
    const recipes = new Map(
      loadRecipes(
        db,
        inArray(
          recipe.id,
          rows.flatMap((r) => r.recipeId ?? []),
        ),
      ).map((r) => [r.id, r]),
    );
    const foods = new Map(
      db
        .select()
        .from(ingredient)
        .where(
          inArray(
            ingredient.id,
            rows.flatMap((r) => r.ingredientId ?? []),
          ),
        )
        .all()
        .map((food) => [food.id, food]),
    );
    return rows.map((r) => {
      const food = r.ingredientId ? foods.get(r.ingredientId) : undefined;
      const dish = r.recipeId ? recipes.get(r.recipeId) : undefined;
      const { kcal, carbs, protein, fat } = food
        ? nutritionPerGram(food)
        : (dish?.nutritionPerServing ?? NOTHING);
      return {
        ...r,
        recipeName: food?.name ?? dish?.name ?? "",
        kcalPerServing: kcal,
        nutrition: { kcal, carbs, protein, fat },
        category: food?.category ?? null,
        drawing: dish?.drawing ?? null,
      };
    });
  };
  // A hidden recipe or ingredient is never offered or copied.
  const available = or(
    inArray(
      mealEntry.ingredientId,
      db
        .select({ id: ingredient.id })
        .from(ingredient)
        .where(isNull(ingredient.archivedAt)),
    ),
    inArray(
      mealEntry.recipeId,
      db
        .select({ id: recipe.id })
        .from(recipe)
        .where(isNull(recipe.archivedAt)),
    ),
  );
  /** Food logged for today or a past day is eaten; on a day to come it stays planned. */
  const eatenAtFor = (date: string) => {
    const at = now();
    return date <= at.toLocaleDateString("en-CA")
      ? at.toISOString()
      : undefined;
  };
  const inWeek = (id: number | null, isoWeek: string) =>
    entries(and(eq(mealEntry.id, id ?? 0), eq(mealEntry.isoWeek, isoWeek))!)[0];
  const one = (id: number) => entries(eq(mealEntry.id, id))[0];
  const weekParam = (c: Context) => {
    const week = IsoWeek.safeParse(c.req.param("isoWeek"));
    return week.success ? week.data : null;
  };
  const badWeek = (c: Context) => bad(c, "isoWeek", "Invalid ISO week");

  // Rewrites the positions of one slot with `id` at `index` (the end when omitted).
  const place = (
    id: number,
    date: string,
    slot: (typeof SLOTS)[number],
    index?: number,
  ) => {
    const ids = db
      .select({ id: mealEntry.id })
      .from(mealEntry)
      .where(
        and(
          eq(mealEntry.date, date),
          eq(mealEntry.slot, slot),
          ne(mealEntry.id, id),
        ),
      )
      .orderBy(asc(mealEntry.position), asc(mealEntry.id))
      .all()
      .map((r) => r.id);
    ids.splice(index ?? ids.length, 0, id);
    ids.forEach((entryId, position) =>
      db
        .update(mealEntry)
        .set({ position })
        .where(eq(mealEntry.id, entryId))
        .run(),
    );
  };

  type Foods = { recipeId?: number | null; ingredientId?: number | null }[];
  const foodsExist = (rows: Foods, where?: SQL) => {
    const recipes = new Set(rows.flatMap((e) => e.recipeId ?? []));
    const foods = new Set(rows.flatMap((e) => e.ingredientId ?? []));
    const count = (table: typeof recipe | typeof ingredient, where?: SQL) =>
      db.select({ id: table.id }).from(table).where(where).all().length;
    return (
      count(recipe, and(inArray(recipe.id, [...recipes]), where)) ===
        recipes.size &&
      count(ingredient, inArray(ingredient.id, [...foods])) === foods.size
    );
  };

  const plan = (isoWeek: string) => {
    const all = entries(eq(mealEntry.isoWeek, isoWeek));
    return {
      isoWeek,
      days: weekDays(isoWeek).map((date) => ({
        date,
        slots: Object.fromEntries(
          SLOTS.map((slot) => [
            slot,
            all.filter((e) => e.date === date && e.slot === slot),
          ]),
        ),
      })),
    };
  };

  // Adds the entry at the end of its slot; the week row is created on the first one.
  const append = (
    tx: Pick<Db, "insert" | "select">,
    v: MealEntryInput & { isoWeek: string; eatenAt?: string },
  ) => {
    tx.insert(planWeek)
      .values({ isoWeek: v.isoWeek })
      .onConflictDoNothing()
      .run();
    const last = tx
      .select({ n: max(mealEntry.position) })
      .from(mealEntry)
      .where(and(eq(mealEntry.date, v.date), eq(mealEntry.slot, v.slot)))
      .get();
    const servings = "quantity" in v ? v.quantity : v.servings;
    return tx
      .insert(mealEntry)
      .values({
        isoWeek: v.isoWeek,
        date: v.date,
        slot: v.slot,
        recipeId: v.recipeId,
        ingredientId: v.ingredientId,
        servings,
        eatenAt: v.eatenAt,
        eatenServings: v.eatenAt ? servings : null,
        position: (last?.n ?? -1) + 1,
      })
      .returning({ id: mealEntry.id })
      .get().id;
  };

  /** What was eaten in the 28 days up to `date`, most used first. Each food is its latest entry. */
  function frequent(date: string) {
    const uses = Map.groupBy(
      entries(
        and(
          isNotNull(mealEntry.eatenAt),
          lte(mealEntry.date, date),
          sql`${mealEntry.date} > date(${date}, '-28 days')`,
          available,
        )!,
      ).sort((a, b) => b.date.localeCompare(a.date)),
      (e) =>
        e.ingredientId ? `food ${e.ingredientId}` : `recipe ${e.recipeId}`,
    );
    return [...uses.values()]
      .sort((a, b) => b.length - a.length)
      .map(([latest]) => latest!);
  }

  function suggestions(isoWeek: string) {
    const goal = db.select().from(targets).where(eq(targets.id, 1)).get();
    if (!goal) return [];
    const recipes = loadRecipes(db, isNull(recipe.archivedAt)).sort(
      (a, b) => a.id - b.id,
    );
    return suggestMeals(
      weekDays(isoWeek),
      now().toLocaleDateString("en-CA"),
      recipes,
      entries(eq(mealEntry.isoWeek, isoWeek)).map((entry) => ({
        ...entry,
        servings: entry.eatenServings ?? entry.servings,
        proteinPerServing: entry.nutrition.protein,
      })),
      { kcal: goal.kcal, protein: goal.proteinG },
    );
  }

  return new Hono()
    .get("/:isoWeek/suggestions", (c) => {
      const isoWeek = weekParam(c);
      return isoWeek ? c.json(suggestions(isoWeek)) : badWeek(c);
    })
    .post("/changes", async (c) => {
      const body = await parseBody(c, PlanChange);
      if ("error" in body) return body.error;
      const { put, remove } = body.data;
      const today = now().toLocaleDateString("en-CA");
      if (put.some((e) => e.eatenAt && e.date > today))
        return bad(c, "date", "Date is in the future");
      const isNew = put.filter((e) => e.id === undefined);
      // An archived recipe stays where it is, but can't be planned again.
      if (!foodsExist(put) || !foodsExist(isNew, isNull(recipe.archivedAt)))
        return notFound(c, "Food");
      const added = withStock(db, (tx) => {
        const replaced = put.flatMap((e) => e.id ?? []);
        tx.delete(mealEntry)
          .where(inArray(mealEntry.id, [...remove, ...replaced]))
          .run();
        return put.flatMap((entry) => {
          const isoWeek = isoWeekOf(entry.date);
          tx.insert(planWeek).values({ isoWeek }).onConflictDoNothing().run();
          const { last } = tx
            .select({ last: max(mealEntry.position) })
            .from(mealEntry)
            .where(
              and(
                eq(mealEntry.date, entry.date),
                eq(mealEntry.slot, entry.slot),
              ),
            )
            .get()!;
          const { id } = tx
            .insert(mealEntry)
            .values({
              ...entry,
              isoWeek,
              position: entry.position ?? (last ?? -1) + 1,
            })
            .returning({ id: mealEntry.id })
            .get();
          return entry.id === undefined ? id : [];
        });
      });
      return c.json({ added });
    })
    .get("/frequent", (c) => {
      const date = IsoDate.safeParse(c.req.query("date"));
      return date.success
        ? c.json(frequent(date.data))
        : bad(c, "date", "Invalid date");
    })
    .get("/:isoWeek", (c) => {
      const isoWeek = weekParam(c);
      return isoWeek ? c.json(plan(isoWeek)) : badWeek(c);
    })
    .post("/:isoWeek/entries", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const body = await parseBody(c, MealEntryInput);
      if ("error" in body) return body.error;
      const { date, recipeId, ingredientId, logged } = body.data;
      if (!weekDays(isoWeek).includes(date))
        return bad(c, "date", "Date is outside the week");
      if (ingredientId) {
        if (
          !db
            .select()
            .from(ingredient)
            .where(eq(ingredient.id, ingredientId))
            .get()
        )
          return notFound(c, "Ingredient");
      } else if (
        !db
          .select()
          .from(recipe)
          .where(and(eq(recipe.id, recipeId!), isNull(recipe.archivedAt)))
          .get()
      )
        return notFound(c, "Recipe");
      const eatenAt = logged ? eatenAtFor(date) : undefined;
      const id = withStock(db, (tx) =>
        append(tx, { ...body.data, isoWeek, eatenAt }),
      );
      return c.json(one(id), 201);
    })
    .patch("/:isoWeek/entries/:id", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const id = idParam(c);
      const current = id && one(id);
      if (!current || current.isoWeek !== isoWeek)
        return notFound(c, "Meal entry");
      const body = await parseBody(c, MealEntryPatch);
      if ("error" in body) return body.error;
      const { date = current.date, slot = current.slot } = body.data;
      if (!weekDays(isoWeek).includes(date))
        return bad(c, "date", "Date is outside the week");
      withStock(db, () => {
        db.update(mealEntry)
          .set({
            date,
            slot,
            servings: body.data.servings ?? current.servings,
            ...(current.ingredientId &&
            current.eatenAt &&
            body.data.servings !== undefined
              ? { eatenServings: body.data.servings }
              : {}),
          })
          .where(eq(mealEntry.id, current.id))
          .run();
        const moved = date !== current.date || slot !== current.slot;
        if (moved || body.data.position !== undefined)
          place(current.id, date, slot, body.data.position);
      });
      return c.json(one(current.id));
    })
    .put("/:isoWeek/days/:date", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const date = c.req.param("date");
      if (!weekDays(isoWeek).includes(date))
        return bad(c, "date", "Date is outside the week");
      const body = await parseBody(c, DayEntries);
      if ("error" in body) return body.error;
      const day = body.data;
      if (!foodsExist(day)) return notFound(c, "Food");
      withStock(db, (tx) => {
        const ids = day.map((e) => e.id);
        tx.delete(mealEntry)
          .where(or(eq(mealEntry.date, date), inArray(mealEntry.id, ids)))
          .run();
        if (!day.length) return;
        tx.insert(planWeek).values({ isoWeek }).onConflictDoNothing().run();
        tx.insert(mealEntry)
          .values(day.map((e) => ({ ...e, isoWeek, date })))
          .run();
      });
      return c.json(plan(isoWeek));
    })
    .post("/:isoWeek/copy-meal", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const body = await parseBody(c, CopyMealInput);
      if ("error" in body) return body.error;
      const { from, date, slot } = body.data;
      if (!weekDays(isoWeek).includes(date))
        return bad(c, "date", "Date is outside the week");
      const meal = entries(
        and(eq(mealEntry.date, from), eq(mealEntry.slot, slot), available)!,
      );
      if (!meal.length) return notFound(c, "Meal");
      withStock(db, (tx) => {
        for (const entry of meal)
          append(tx, {
            isoWeek,
            date,
            slot,
            eatenAt: eatenAtFor(date),
            ...mealReference({
              ...entry,
              servings: entry.eatenServings ?? entry.servings,
            }),
          });
      });
      return c.json(plan(isoWeek));
    })
    .post("/:isoWeek/entries/:id/eaten", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const body = await parseBody(c, EatenInput.default({}));
      if ("error" in body) return body.error;
      const current = inWeek(idParam(c), isoWeek);
      if (!current) return notFound(c, "Meal entry");
      const at = now();
      const today = new Date(at.getTime() - at.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10); // the server's local date
      if (current.date > today) return bad(c, "date", "Date is in the future");
      withStock(db, (tx) =>
        tx
          .update(mealEntry)
          .set({
            eatenServings:
              (current.ingredientId
                ? body.data.quantity
                : body.data.servings) ?? current.servings,
            eatenAt: at.toISOString(),
          })
          .where(eq(mealEntry.id, current.id))
          .run(),
      );
      return c.json(one(current.id));
    })
    .delete("/:isoWeek/entries/:id/eaten", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const current = inWeek(idParam(c), isoWeek);
      if (!current) return notFound(c, "Meal entry");
      if (
        current.recipeId &&
        db
          .select({ id: recipe.id })
          .from(recipe)
          .where(
            and(eq(recipe.id, current.recipeId), isNotNull(recipe.archivedAt)),
          )
          .get()
      )
        return c.json(apiError("CONFLICT", "This recipe is archived"), 409);
      withStock(db, (tx) =>
        tx
          .update(mealEntry)
          .set({ eatenServings: null, eatenAt: null })
          .where(eq(mealEntry.id, current.id))
          .run(),
      );
      return c.json(one(current.id));
    })
    .delete("/:isoWeek/entries/:id", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const id = idParam(c);
      const row =
        id &&
        withStock(db, (tx) =>
          tx
            .delete(mealEntry)
            .where(and(eq(mealEntry.id, id), eq(mealEntry.isoWeek, isoWeek)))
            .returning()
            .get(),
        );
      return row ? c.body(null, 204) : notFound(c, "Meal entry");
    });
}
