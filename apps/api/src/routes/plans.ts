import {
  CopyMealInput,
  CopyMode,
  DayEntries,
  EatenInput,
  IsoWeek,
  MealEntryInput,
  MealEntryPatch,
  MealType,
  IsoDate,
  apiError,
  copyWeek,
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
import { z } from "zod";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  mealEntry,
  planWeek,
  recipe,
  targets,
} from "../db/schema.ts";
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
      };
    });
  };
  // The API refuses to plan an archived recipe, so it never offers or copies one.
  const available = or(
    isNotNull(mealEntry.ingredientId),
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
    const planned = entries(eq(mealEntry.isoWeek, isoWeek));
    const foodNutrients = new Map(
      db
        .select()
        .from(ingredient)
        .where(
          inArray(
            ingredient.id,
            planned.flatMap((e) => e.ingredientId ?? []),
          ),
        )
        .all()
        .map((row) => [row.id, nutritionPerGram(row).protein]),
    );
    const byRecipe = new Map(
      recipes.map((r) => [r.id, r.nutritionPerServing.protein]),
    );
    return suggestMeals(
      weekDays(isoWeek),
      now().toLocaleDateString("en-CA"),
      recipes,
      planned.map((e) => ({
        ...e,
        proteinPerServing: e.ingredientId
          ? foodNutrients.get(e.ingredientId)
          : byRecipe.get(e.recipeId!),
      })),
      { kcal: goal.kcal, protein: goal.proteinG },
    );
  }

  const SuggestionInput = z.object({
    date: IsoDate,
    slot: MealType,
    recipeId: z.number().int().positive(),
    servings: z.number().positive(),
  });
  return new Hono()
    .get("/:isoWeek/suggestions", (c) => {
      const isoWeek = weekParam(c);
      return isoWeek ? c.json(suggestions(isoWeek)) : badWeek(c);
    })
    .post("/:isoWeek/suggestions", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, z.array(SuggestionInput).min(1).max(28));
      if ("error" in input) return input.error;
      const key = ({
        date,
        slot,
        recipeId,
        servings,
      }: z.infer<typeof SuggestionInput>) =>
        `${date}/${slot}/${recipeId}/${servings}`;
      return db.transaction((tx) => {
        const proposed = new Set(suggestions(isoWeek).map(key));
        if (!input.data.every((entry) => proposed.delete(key(entry))))
          return c.json(
            apiError("CONFLICT", "The plan changed. Refresh suggested meals."),
            409,
          );
        for (const entry of input.data) append(tx, { ...entry, isoWeek });
        return c.json(plan(isoWeek));
      });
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
      const id = db.transaction((tx) =>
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
      db.transaction(() => {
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
      const exist = (table: typeof recipe | typeof ingredient, ids: number[]) =>
        db
          .select({ id: table.id })
          .from(table)
          .where(inArray(table.id, ids))
          .all().length === new Set(ids).size;
      if (
        !exist(
          recipe,
          day.flatMap((e) => e.recipeId ?? []),
        ) ||
        !exist(
          ingredient,
          day.flatMap((e) => e.ingredientId ?? []),
        )
      )
        return notFound(c, "Food");
      db.transaction((tx) => {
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
      db.transaction((tx) => {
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
    .post("/:isoWeek/copy-from/:otherWeek", async (c) => {
      const to = weekParam(c);
      const from = IsoWeek.safeParse(c.req.param("otherWeek"));
      if (!to || !from.success) return badWeek(c);
      const body = await parseBody(c, z.object({ mode: CopyMode }));
      if ("error" in body) return body.error;
      if (from.data === to) return bad(c, "otherWeek", "Pick another week");
      const source = entries(and(eq(mealEntry.isoWeek, from.data), available)!);
      if (!source.length) return notFound(c, "Source week");
      const target = entries(eq(mealEntry.isoWeek, to));
      const { remove, add } = copyWeek(
        source,
        from.data,
        to,
        target,
        body.data.mode,
      );
      db.transaction((tx) => {
        tx.delete(mealEntry).where(inArray(mealEntry.id, remove)).run();
        for (const entry of add) append(tx, { ...entry, isoWeek: to });
      });
      return c.json(plan(to));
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
      db.update(mealEntry)
        .set({
          eatenServings:
            (current.ingredientId ? body.data.quantity : body.data.servings) ??
            current.servings,
          eatenAt: at.toISOString(),
        })
        .where(eq(mealEntry.id, current.id))
        .run();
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
      db.update(mealEntry)
        .set({ eatenServings: null, eatenAt: null })
        .where(eq(mealEntry.id, current.id))
        .run();
      return c.json(one(current.id));
    })
    .delete("/:isoWeek/entries/:id", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const id = idParam(c);
      const row =
        id &&
        db
          .delete(mealEntry)
          .where(and(eq(mealEntry.id, id), eq(mealEntry.isoWeek, isoWeek)))
          .returning()
          .get();
      return row ? c.body(null, 204) : notFound(c, "Meal entry");
    });
}
