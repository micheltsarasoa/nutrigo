import {
  apiError,
  IngredientImportInput,
  IngredientInput,
  IngredientPatch,
  type IngredientUsage,
  isoWeekOf,
  toGrams,
  type NutritionSource,
} from "@nutrigo/shared";
import { and, asc, count, eq, isNull, like, sql } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import {
  ciqualFood,
  ingredient,
  mealEntry,
  recipe,
  recipeIngredient,
  settings,
  shoppingItem,
} from "../db/schema.ts";
import { idParam, isUniqueViolation, notFound, parseBody } from "./http.ts";
import { searchNutrition } from "./nutrition-catalog.ts";
import { repriceLists } from "./planned-items.ts";

// SPEC-002 §5.
export function ingredientRoutes(db: Db, now: () => Date = () => new Date()) {
  const nameTaken = (c: Context) =>
    c.json(apiError("CONFLICT", "An ingredient with this name exists"), 409);
  const sourceSettings = () =>
    db.select().from(settings).where(eq(settings.id, 1)).get();
  function create(
    c: Context,
    input: IngredientInput,
    source: NutritionSource | "manual",
    externalId?: string,
  ) {
    try {
      const row = db
        .insert(ingredient)
        .values({
          ...input,
          source,
          externalId,
          updatedAt: new Date().toISOString(),
        })
        .returning()
        .get();
      return c.json(row, 201);
    } catch (err) {
      if (isUniqueViolation(err)) return nameTaken(c);
      throw err;
    }
  }
  const activeRecipes = (ingredientId: number) =>
    db
      .select({
        id: recipe.id,
        name: recipe.name,
        servings: recipe.servings,
        line: recipeIngredient,
      })
      .from(recipeIngredient)
      .innerJoin(recipe, eq(recipe.id, recipeIngredient.recipeId))
      .where(
        and(
          eq(recipeIngredient.ingredientId, ingredientId),
          isNull(recipe.archivedAt),
        ),
      )
      .orderBy(asc(recipe.name))
      .all();

  return new Hono()
    .get("/search", async (c) => {
      const query = c.req.query("q")?.trim() ?? "";
      if (query.length < 2 || query.length > 100)
        return c.json(
          apiError("VALIDATION_FAILED", "Use 2 to 100 characters"),
          400,
        );
      const config = sourceSettings();
      return c.json(
        await searchNutrition(
          db,
          query,
          config?.sourceCiqual === 1,
          config?.sourceOff === 1,
        ),
      );
    })
    .post("/import", async (c) => {
      const body = await parseBody(c, IngredientImportInput);
      if ("error" in body) return body.error;
      const { source, externalId, ingredient: input } = body.data;
      const config = sourceSettings();
      if (
        (source === "ciqual" ? config?.sourceCiqual : config?.sourceOff) !== 1
      )
        return c.json(
          apiError("VALIDATION_FAILED", "This nutrition source is turned off"),
          400,
        );
      if (
        source === "ciqual" &&
        !db
          .select({ id: ciqualFood.externalId })
          .from(ciqualFood)
          .where(eq(ciqualFood.externalId, externalId))
          .get()
      )
        return notFound(c, "Ciqual food");
      return create(c, input, source, externalId);
    })
    .get("/", (c) => {
      const q = c.req.query("q");
      const rows = db
        .select()
        .from(ingredient)
        .where(q ? like(ingredient.name, `%${q}%`) : undefined)
        .orderBy(sql`${ingredient.name} collate nocase`)
        .all();
      const activeUses = db
        .select({ ingredientId: recipeIngredient.ingredientId, uses: count() })
        .from(recipeIngredient)
        .innerJoin(recipe, eq(recipe.id, recipeIngredient.recipeId))
        .where(isNull(recipe.archivedAt))
        .groupBy(recipeIngredient.ingredientId)
        .all();
      const usesById = new Map(
        activeUses.map(({ ingredientId, uses }) => [ingredientId, uses]),
      );
      return c.json(
        rows.map((row) => ({ ...row, recipeUses: usesById.get(row.id) ?? 0 })),
      );
    })
    .post("/", async (c) => {
      const body = await parseBody(c, IngredientInput);
      if ("error" in body) return body.error;
      return create(c, body.data, "manual");
    })
    .get("/:id/usage", (c) => {
      const id = idParam(c);
      const food =
        id && db.select().from(ingredient).where(eq(ingredient.id, id)).get();
      if (!food) return notFound(c, "Ingredient");
      return c.json(
        activeRecipes(food.id).map(
          ({ id, name, servings, line }): IngredientUsage => ({
            id,
            name,
            grams: toGrams(line.quantity, line.unit, food),
            servings,
          }),
        ),
      );
    })
    .post("/:id/replace", async (c) => {
      const id = idParam(c);
      if (!id) return notFound(c, "Ingredient");
      const body = await parseBody(
        c,
        z.object({
          ingredientId: z.number().int().positive(),
          match: z.enum(["weight", "energy"]).default("weight"),
        }),
      );
      if ("error" in body) return body.error;
      const to = body.data.ingredientId;
      if (id === to)
        return c.json(
          apiError("VALIDATION_FAILED", "Choose another ingredient"),
          400,
        );
      return db.transaction((tx) => {
        const source = tx
          .select()
          .from(ingredient)
          .where(eq(ingredient.id, id))
          .get();
        const replacement = tx
          .select()
          .from(ingredient)
          .where(eq(ingredient.id, to))
          .get();
        if (!source || !replacement) return notFound(c, "Ingredient");
        if (
          body.data.match === "energy" &&
          (source.kcal100g === 0 || replacement.kcal100g === 0)
        )
          return c.json(
            apiError(
              "VALIDATION_FAILED",
              "Both foods need a non-zero energy value",
            ),
            400,
          );
        const factor =
          body.data.match === "energy"
            ? source.kcal100g / replacement.kcal100g
            : 1;
        const affected = activeRecipes(id);
        for (const { id: recipeId, line } of affected) {
          const current = tx
            .select()
            .from(recipeIngredient)
            .where(
              and(
                eq(recipeIngredient.recipeId, recipeId),
                eq(recipeIngredient.ingredientId, to),
              ),
            )
            .get();
          const existing = current
            ? toGrams(current.quantity, current.unit, replacement)
            : 0;
          const weight =
            existing + toGrams(line.quantity, line.unit, source) * factor;
          tx.delete(recipeIngredient)
            .where(
              and(
                eq(recipeIngredient.recipeId, recipeId),
                eq(recipeIngredient.ingredientId, id),
              ),
            )
            .run();
          const value = {
            quantity: weight,
            unit: "g" as const,
            position: Math.min(
              line.position,
              current?.position ?? line.position,
            ),
          };
          tx.insert(recipeIngredient)
            .values({ recipeId, ingredientId: to, ...value })
            .onConflictDoUpdate({
              target: [
                recipeIngredient.recipeId,
                recipeIngredient.ingredientId,
              ],
              set: value,
            })
            .run();
          tx.update(recipe)
            .set({ updatedAt: new Date().toISOString() })
            .where(eq(recipe.id, recipeId))
            .run();
        }
        return c.json({ replacedCount: affected.length });
      });
    })
    .get("/:id", (c) => {
      const id = idParam(c);
      const row =
        id && db.select().from(ingredient).where(eq(ingredient.id, id)).get();
      return row ? c.json(row) : notFound(c, "Ingredient");
    })
    .patch("/:id", async (c) => {
      const id = idParam(c);
      if (!id) return notFound(c, "Ingredient");
      const body = await parseBody(c, IngredientPatch);
      if ("error" in body) return body.error;
      try {
        const row = db
          .update(ingredient)
          .set({ ...body.data, updatedAt: new Date().toISOString() })
          .where(eq(ingredient.id, id))
          .returning()
          .get();
        if (!row) return notFound(c, "Ingredient");
        repriceLists(db, row, isoWeekOf(now().toLocaleDateString("en-CA")));
        return c.json(row);
      } catch (err) {
        if (isUniqueViolation(err)) return nameTaken(c);
        throw err;
      }
    })
    .delete("/:id", (c) => {
      const id = idParam(c);
      if (!id) return notFound(c, "Ingredient");
      // AC-9: name the recipes instead of surfacing the RESTRICT error.
      const users = db
        .select({ name: recipe.name })
        .from(recipeIngredient)
        .innerJoin(recipe, eq(recipe.id, recipeIngredient.recipeId))
        .where(eq(recipeIngredient.ingredientId, id))
        .orderBy(asc(recipe.name))
        .all()
        .map((r) => r.name);
      if (users.length)
        return c.json(
          apiError("CONFLICT", `Used by these recipes: ${users.join(", ")}`),
          409,
        );
      if (
        db
          .select({ id: mealEntry.id })
          .from(mealEntry)
          .where(eq(mealEntry.ingredientId, id))
          .get() ||
        db
          .select({ id: shoppingItem.id })
          .from(shoppingItem)
          .where(eq(shoppingItem.ingredientId, id))
          .get()
      )
        return c.json(
          apiError("CONFLICT", "Used in the diary or a grocery list"),
          409,
        );
      const row = db
        .delete(ingredient)
        .where(eq(ingredient.id, id))
        .returning()
        .get();
      return row ? c.body(null, 204) : notFound(c, "Ingredient");
    });
}
