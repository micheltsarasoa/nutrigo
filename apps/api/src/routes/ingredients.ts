import {
  apiError,
  IngredientImportInput,
  IngredientInput,
  IngredientPatch,
  IngredientReplaced,
  type IngredientUsage,
  isoWeekOf,
  replacedGrams,
  toGrams,
  type NutritionSource,
} from "@nutrigo/shared";
import { and, asc, count, eq, inArray, isNull, like, sql } from "drizzle-orm";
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
import {
  idParam,
  Ids,
  isUniqueViolation,
  notFound,
  parseBody,
} from "./http.ts";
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
  /** An ingredient that isn't hidden. */
  const active = (id: number | null) =>
    and(eq(ingredient.id, id ?? 0), isNull(ingredient.archivedAt));
  const find = (id: number | null) =>
    db.select().from(ingredient).where(active(id)).get();
  /** The lines of the recipes that still exist, by the name of the recipe. */
  const recipeLines = (ingredientIds: number[]) =>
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
          inArray(recipeIngredient.ingredientId, ingredientIds),
          isNull(recipe.archivedAt),
        ),
      )
      .orderBy(asc(recipe.name))
      .all();
  const usedBy = (c: Context, names: string[]) =>
    c.json(
      apiError(
        "CONFLICT",
        `Used by these recipes: ${[...new Set(names)].join(", ")}`,
      ),
      409,
    );

  return (
    new Hono()
      .get("/search", async (c) => {
        const query = c.req.query("q")?.trim() ?? "";
        if (query.length < 2 || query.length > 100)
          return c.json(
            apiError("VALIDATION_FAILED", "Use 2 to 100 characters"),
            400,
          );
        const config = sourceSettings();
        // `source` searches this one alone.
        const only = c.req.query("source");
        return c.json(
          await searchNutrition(
            db,
            query,
            config?.sourceCiqual === 1 && only !== "off",
            config?.sourceOff === 1 && only !== "ciqual",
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
            apiError(
              "VALIDATION_FAILED",
              "This nutrition source is turned off",
            ),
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
          .where(
            and(
              isNull(ingredient.archivedAt),
              q ? like(ingredient.name, `%${q}%`) : undefined,
            ),
          )
          .orderBy(sql`${ingredient.name} collate nocase`)
          .all();
        const activeUses = db
          .select({
            ingredientId: recipeIngredient.ingredientId,
            uses: count(),
          })
          .from(recipeIngredient)
          .innerJoin(recipe, eq(recipe.id, recipeIngredient.recipeId))
          .where(isNull(recipe.archivedAt))
          .groupBy(recipeIngredient.ingredientId)
          .all();
        const usesById = new Map(
          activeUses.map(({ ingredientId, uses }) => [ingredientId, uses]),
        );
        return c.json(
          rows.map((row) => ({
            ...row,
            recipeUses: usesById.get(row.id) ?? 0,
          })),
        );
      })
      .post("/", async (c) => {
        const body = await parseBody(c, IngredientInput);
        if ("error" in body) return body.error;
        return create(c, body.data, "manual");
      })
      // Hides the ingredients, or brings them back (ADR-0020).
      .put("/archived", async (c) => {
        const body = await parseBody(
          c,
          z.object({ ids: Ids, archived: z.boolean() }),
        );
        if ("error" in body) return body.error;
        const { ids, archived } = body.data;
        const users = archived ? recipeLines(ids) : [];
        if (users.length)
          return usedBy(
            c,
            users.map(({ name }) => name),
          );
        try {
          db.update(ingredient)
            .set({ archivedAt: archived ? new Date().toISOString() : null })
            .where(inArray(ingredient.id, ids))
            .run();
        } catch (err) {
          if (isUniqueViolation(err)) return nameTaken(c);
          throw err;
        }
        return c.body(null, 204);
      })
      .get("/:id/usage", (c) => {
        const food = find(idParam(c));
        if (!food) return notFound(c, "Ingredient");
        return c.json(
          recipeLines([food.id]).map(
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
          const source = find(id);
          const replacement = find(to);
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
          const affected = recipeLines([id]);
          const before: IngredientReplaced["before"] = [];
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
            before.push(line, ...(current ? [current] : []));
            const existing = current
              ? toGrams(current.quantity, current.unit, replacement)
              : 0;
            const weight =
              existing +
              replacedGrams(
                toGrams(line.quantity, line.unit, source),
                source,
                replacement,
                body.data.match,
              );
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
          return c.json({
            replacedCount: affected.length,
            before,
          } satisfies IngredientReplaced);
        });
      })
      // Puts the lines back as they were: `lines` is the `before` of the replacement.
      .post("/:id/replace/undo", async (c) => {
        const id = idParam(c);
        const body = await parseBody(
          c,
          z.object({
            ingredientId: z.number().int().positive(),
            lines: IngredientReplaced.shape.before,
          }),
        );
        if ("error" in body) return body.error;
        const { ingredientId, lines } = body.data;
        const pair = [id ?? 0, ingredientId];
        if (!lines.every((line) => pair.includes(line.ingredientId)))
          return c.json(
            apiError("VALIDATION_FAILED", "Not a line of this replacement"),
            400,
          );
        const recipeIds = lines.map(({ recipeId }) => recipeId);
        db.transaction((tx) => {
          tx.delete(recipeIngredient)
            .where(
              and(
                inArray(recipeIngredient.recipeId, recipeIds),
                inArray(recipeIngredient.ingredientId, pair),
              ),
            )
            .run();
          if (lines.length) tx.insert(recipeIngredient).values(lines).run();
        });
        return c.body(null, 204);
      })
      .get("/:id", (c) => {
        const row = find(idParam(c));
        return row ? c.json(row) : notFound(c, "Ingredient");
      })
      .patch("/:id", async (c) => {
        const id = idParam(c);
        if (!id) return notFound(c, "Ingredient");
        const body = await parseBody(c, IngredientPatch);
        if ("error" in body) return body.error;
        if (body.data.gramsPerUnit === null) {
          const counted = recipeLines([id]).filter(
            ({ line }) => line.unit === "piece",
          );
          if (counted.length)
            return c.json(
              apiError(
                "CONFLICT",
                `Counted in pieces by these recipes: ${counted.map(({ name }) => name).join(", ")}`,
              ),
              409,
            );
        }
        try {
          const row = db
            .update(ingredient)
            .set({ ...body.data, updatedAt: new Date().toISOString() })
            .where(active(id))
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
        if (users.length) return usedBy(c, users);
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
      })
  );
}
