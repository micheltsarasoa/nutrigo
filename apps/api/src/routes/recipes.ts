import {
  apiError,
  healthScore,
  IsoDate,
  nutritionPerServing,
  RecipeInput,
  RecipeQuery,
  type RecipesArchived,
  totalTime,
  type RecipeDetail,
  type RecipeSort,
} from "@nutrigo/shared";
import { and, asc, eq, inArray, isNull, like, or, type SQL } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  mealEntry,
  recipe,
  recipeIngredient,
  recipeStep,
  recipeTool,
} from "../db/schema.ts";
import { idParam, notFound, parseBody, validationFailed } from "./http.ts";

// Recipes with their ordered lists and computed nutrition (SPEC-002 §5, §7).
export function loadRecipes(db: Db, where?: SQL): RecipeDetail[] {
  const rows = db.select().from(recipe).where(where).all();
  const ids = rows.map((r) => r.id);
  const lines = db
    .select({ line: recipeIngredient, ingredient })
    .from(recipeIngredient)
    .innerJoin(ingredient, eq(ingredient.id, recipeIngredient.ingredientId))
    .where(inArray(recipeIngredient.recipeId, ids))
    .orderBy(asc(recipeIngredient.position))
    .all();
  const steps = db
    .select()
    .from(recipeStep)
    .where(inArray(recipeStep.recipeId, ids))
    .orderBy(asc(recipeStep.position))
    .all();
  const tools = db
    .select()
    .from(recipeTool)
    .where(inArray(recipeTool.recipeId, ids))
    .orderBy(asc(recipeTool.position))
    .all();
  const meals = db
    .select({
      recipeId: mealEntry.recipeId,
      date: mealEntry.date,
      slot: mealEntry.slot,
      eatenAt: mealEntry.eatenAt,
    })
    .from(mealEntry)
    .where(inArray(mealEntry.recipeId, ids))
    .orderBy(asc(mealEntry.date), asc(mealEntry.position))
    .all();

  return rows.map(({ notesMd, ...r }) => {
    const own = lines.filter((l) => l.line.recipeId === r.id);
    const nutrition = nutritionPerServing({
      servings: r.servings,
      ingredients: own.map((l) => ({ ...l.line, ingredient: l.ingredient })),
    });
    const uses = meals.filter((m) => m.recipeId === r.id);
    const eaten = uses.filter((m) => m.eatenAt);
    const categories = own.map((l) => l.ingredient.category);
    return {
      ...r,
      notes: notesMd,
      lastCooked:
        [r.lastCooked ?? "", eaten.at(-1)?.date ?? ""].sort().at(-1) || null,
      plannedMeals: uses
        .filter((m) => !m.eatenAt)
        .map(({ date, slot }) => ({ date, slot })),
      eatenCount: eaten.length,
      ingredients: own.map(({ line, ingredient: i }) => ({
        ingredientId: i.id,
        name: i.name,
        secondName: i.secondName,
        quantity: line.quantity,
        unit: line.unit,
      })),
      steps: steps
        .filter((s) => s.recipeId === r.id)
        .map(({ title, body }) => ({ title, body })),
      tools: tools
        .filter((t) => t.recipeId === r.id)
        .map(({ name }) => ({ name })),
      nutritionPerServing: nutrition,
      healthScore: healthScore(nutrition, categories),
      totalMin: totalTime(r),
    };
  });
}

const Ids = z.array(z.number().int().positive()).min(1).max(100);

// Best first; a missing value (null) sorts last.
const SORTS: Record<RecipeSort, (r: RecipeDetail) => number | string | null> = {
  name: (r) => r.name.toLowerCase(),
  kcal: (r) => r.nutritionPerServing.kcal,
  health: (r) => -r.healthScore,
  time: (r) => r.totalMin,
  rating: (r) => (r.rating == null ? null : -r.rating),
};

// Checks Zod can't do: each ingredient exists, and pieces have grams per unit (toGrams needs it).
function lineErrors(db: Db, input: RecipeInput) {
  const found = db
    .select()
    .from(ingredient)
    .where(
      inArray(
        ingredient.id,
        input.ingredients.map((l) => l.ingredientId),
      ),
    )
    .all();
  const fields: Record<string, string> = {};
  input.ingredients.forEach((line, i) => {
    const ing = found.find((f) => f.id === line.ingredientId);
    if (!ing) fields[`ingredients.${i}.ingredientId`] = "not_found";
    else if (line.unit === "piece" && !ing.gramsPerUnit)
      fields[`ingredients.${i}.unit`] = "grams_per_unit_missing";
  });
  return Object.keys(fields).length ? fields : null;
}

// Replaces the recipe row and all its lists; the caller wraps it in a transaction.
function writeRecipe(
  tx: Pick<Db, "insert" | "update" | "delete">,
  input: RecipeInput,
  id?: number,
) {
  const { ingredients, steps, tools, notes, ...fields } = input;
  const values = {
    ...fields,
    notesMd: notes,
    updatedAt: new Date().toISOString(),
  };
  const row = id
    ? tx
        .update(recipe)
        .set(values)
        .where(and(eq(recipe.id, id), isNull(recipe.archivedAt)))
        .returning({ id: recipe.id })
        .get()
    : tx.insert(recipe).values(values).returning({ id: recipe.id }).get();
  if (!row) return null;
  for (const table of [recipeIngredient, recipeStep, recipeTool])
    tx.delete(table).where(eq(table.recipeId, row.id)).run();
  const recipeId = row.id;
  if (ingredients.length)
    tx.insert(recipeIngredient)
      .values(ingredients.map((l, position) => ({ ...l, recipeId, position })))
      .run();
  if (steps.length)
    tx.insert(recipeStep)
      .values(steps.map((s, position) => ({ ...s, recipeId, position })))
      .run();
  if (tools.length)
    tx.insert(recipeTool)
      .values(tools.map((t, position) => ({ ...t, recipeId, position })))
      .run();
  return recipeId;
}

export function recipeRoutes(db: Db) {
  const save = async (c: Context, id?: number) => {
    const body = await parseBody(c, RecipeInput);
    if ("error" in body) return body.error;
    const fields = lineErrors(db, body.data);
    if (fields)
      return c.json(
        apiError("VALIDATION_FAILED", "Invalid ingredients", fields),
        400,
      );
    const savedId = db.transaction((tx) => writeRecipe(tx, body.data, id));
    if (!savedId) return notFound(c, "Recipe");
    return c.json(loadRecipes(db, eq(recipe.id, savedId))[0], id ? 200 : 201);
  };

  return (
    new Hono()
      .get("/", (c) => {
        const query = RecipeQuery.safeParse(c.req.query());
        if (!query.success) return validationFailed(c, query.error);
        const { q, mealType, sort } = query.data;
        const key = SORTS[sort];
        const list = loadRecipes(
          db,
          and(
            isNull(recipe.archivedAt),
            q
              ? or(
                  like(recipe.name, `%${q}%`),
                  inArray(
                    recipe.id,
                    db
                      .select({ id: recipeIngredient.recipeId })
                      .from(recipeIngredient)
                      .innerJoin(
                        ingredient,
                        eq(ingredient.id, recipeIngredient.ingredientId),
                      )
                      .where(like(ingredient.name, `%${q}%`)),
                  ),
                )
              : undefined,
          ),
        )
          .filter((r) => !mealType || r.mealTypes.includes(mealType))
          .sort((a, b) => {
            const [x, y] = [key(a), key(b)];
            if (x === y) return 0;
            if (x === null) return 1;
            if (y === null) return -1;
            return x < y ? -1 : 1;
          });
        return c.json(
          list.map((r) => ({
            id: r.id,
            name: r.name,
            description: r.description,
            foods: r.ingredients.map(({ name, secondName }) => ({
              name,
              secondName,
            })),
            mealTypes: r.mealTypes,
            isVeggie: r.isVeggie,
            lastCooked: r.lastCooked,
            plannedMeals: r.plannedMeals,
            eatenCount: r.eatenCount,
            rating: r.rating,
            photoPath: r.photoPath,
            drawing: r.drawing,
            kcalPerServing: r.nutritionPerServing.kcal,
            carbsPerServing: r.nutritionPerServing.carbs,
            proteinPerServing: r.nutritionPerServing.protein,
            fatPerServing: r.nutritionPerServing.fat,
            favourite: r.favourite,
            healthScore: r.healthScore,
            totalMin: r.totalMin,
          })),
        );
      })
      .get("/:id", (c) => {
        const id = idParam(c);
        const [found] = id ? loadRecipes(db, eq(recipe.id, id)) : [];
        return found ? c.json(found) : notFound(c, "Recipe");
      })
      .post("/", (c) => save(c))
      .put("/favourites", async (c) => {
        const body = await parseBody(
          c,
          z.object({ ids: Ids, favourite: z.boolean() }),
        );
        if ("error" in body) return body.error;
        const updated = db
          .update(recipe)
          .set({ favourite: body.data.favourite })
          .where(
            and(inArray(recipe.id, body.data.ids), isNull(recipe.archivedAt)),
          )
          .returning({ id: recipe.id })
          .all();
        return c.json({ ids: updated.map((row) => row.id) });
      })
      // Hides the recipes and takes their planned meals off the plan, or brings the recipes back.
      .put("/archived", async (c) => {
        const body = await parseBody(
          c,
          z.object({ ids: Ids, archived: z.boolean() }),
        );
        if ("error" in body) return body.error;
        const { ids, archived } = body.data;
        const meals = db.transaction((tx) => {
          tx.update(recipe)
            .set({ archivedAt: archived ? new Date().toISOString() : null })
            .where(inArray(recipe.id, ids))
            .run();
          if (!archived) return [];
          return tx
            .delete(mealEntry)
            .where(
              and(inArray(mealEntry.recipeId, ids), isNull(mealEntry.eatenAt)),
            )
            .returning({
              date: mealEntry.date,
              slot: mealEntry.slot,
              position: mealEntry.position,
              recipeId: mealEntry.recipeId,
              servings: mealEntry.servings,
            })
            .all();
        });
        return c.json({ meals } satisfies z.infer<typeof RecipesArchived>);
      })
      // Cooked on `date` without a planned meal. Answers with the day marked before, for Undo.
      .put("/:id/cooked", async (c) => {
        const body = await parseBody(c, z.object({ date: IsoDate.nullable() }));
        if ("error" in body) return body.error;
        const own = and(
          eq(recipe.id, idParam(c) ?? 0),
          isNull(recipe.archivedAt),
        );
        const found = db
          .select({ before: recipe.lastCooked })
          .from(recipe)
          .where(own)
          .get();
        if (!found) return notFound(c, "Recipe");
        db.update(recipe).set({ lastCooked: body.data.date }).where(own).run();
        return c.json(found);
      })
      .patch("/:id", (c) => {
        const id = idParam(c);
        return id ? save(c, id) : notFound(c, "Recipe");
      })
      .delete("/:id", (c) => {
        const id = idParam(c);
        if (!id) return notFound(c, "Recipe");
        return db.transaction((tx) => {
          const found = tx
            .select()
            .from(recipe)
            .where(and(eq(recipe.id, id), isNull(recipe.archivedAt)))
            .get();
          if (!found) return notFound(c, "Recipe");
          const meals = tx
            .select({
              date: mealEntry.date,
              slot: mealEntry.slot,
              eatenAt: mealEntry.eatenAt,
            })
            .from(mealEntry)
            .where(eq(mealEntry.recipeId, id))
            .orderBy(
              asc(mealEntry.date),
              asc(mealEntry.position),
              asc(mealEntry.id),
            )
            .all();
          const plannedMeals = meals
            .filter((m) => !m.eatenAt)
            .map(({ date, slot }) => ({ date, slot }));
          const eatenCount = meals.length - plannedMeals.length;
          if (plannedMeals.length && c.req.query("unplan") !== "true")
            return c.json(
              {
                ...apiError("CONFLICT", "The recipe is still planned"),
                plannedMeals,
                eatenCount,
              },
              409,
            );

          if (plannedMeals.length)
            tx.delete(mealEntry)
              .where(and(eq(mealEntry.recipeId, id), isNull(mealEntry.eatenAt)))
              .run();
          if (eatenCount)
            tx.update(recipe)
              .set({ archivedAt: new Date().toISOString() })
              .where(eq(recipe.id, id))
              .run();
          else tx.delete(recipe).where(eq(recipe.id, id)).run();
          return c.body(null, 204);
        });
      })
  );
}
