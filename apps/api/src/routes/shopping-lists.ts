import {
  GenerateInput,
  GroceryScope,
  IsoWeek,
  ItemPatchBatch,
  ShoppingItemInput,
  apiError,
  buildList,
  estimateCost,
  regenerate,
  patchShoppingItem,
  resolveConflict,
  type ListItem,
  type ShoppingList,
} from "@nutrigo/shared";
import { and, asc, eq, gte, inArray, isNull } from "drizzle-orm";
import { Hono, type Context } from "hono";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  mealEntry,
  recipe,
  recipeIngredient,
  shoppingItem,
  shoppingList,
} from "../db/schema.ts";
import { idParam, notFound, parseBody } from "./http.ts";

type Row = typeof shoppingItem.$inferSelect;
const asItem = (r: Row): ListItem & { clientId?: string } => ({
  id: r.id,
  ingredientId: r.ingredientId,
  label: r.label,
  category: r.category,
  quantity: r.quantity,
  unit: r.unit,
  estCostCents: r.estCostCents,
  actualCostCents: r.actualCostCents,
  purchasedAt: r.purchasedAt,
  updatedAt: r.updatedAt,
  ...(r.clientId ? { clientId: r.clientId } : {}),
  ...(r.atHome ? { atHome: true } : {}),
});

const asRow = (i: ListItem) => ({
  ingredientId: i.ingredientId,
  label: i.label,
  category: i.category,
  quantity: i.quantity,
  unit: i.unit,
  estCostCents: i.estCostCents,
  actualCostCents: i.actualCostCents,
  purchasedAt: i.purchasedAt,
  updatedAt: i.updatedAt,
});

// SPEC-005 §5. The estimate is frozen at generation; the "no longer in plan" flag is derived from the current plan.
export function shoppingListRoutes(db: Db, now: () => Date = () => new Date()) {
  const weekParam = (c: Context) => {
    const week = IsoWeek.safeParse(c.req.param("isoWeek"));
    return week.success ? week.data : null;
  };
  const badWeek = (c: Context) =>
    c.json(
      apiError("VALIDATION_FAILED", "Invalid ISO week", {
        isoWeek: "Invalid ISO week",
      }),
      400,
    );
  const listOf = (isoWeek: string) =>
    db
      .select()
      .from(shoppingList)
      .where(eq(shoppingList.isoWeek, isoWeek))
      .get();
  const rowsOf = (listId: number) =>
    db
      .select()
      .from(shoppingItem)
      .where(eq(shoppingItem.listId, listId))
      .orderBy(asc(shoppingItem.id))
      .all();

  const inScope = (isoWeek: string, scope: GroceryScope) =>
    and(
      eq(mealEntry.isoWeek, isoWeek),
      scope === "remaining"
        ? and(
            gte(mealEntry.date, now().toLocaleDateString("en-CA")),
            isNull(mealEntry.eatenAt),
          )
        : undefined,
    );

  /** What the week's plan needs now, with the frozen-at-generation estimate. */
  const planned = (isoWeek: string, scope: GroceryScope = "week") => {
    const entries = db
      .select({
        recipeId: mealEntry.recipeId,
        ingredientId: mealEntry.ingredientId,
        servings: mealEntry.servings,
      })
      .from(mealEntry)
      .where(inScope(isoWeek, scope))
      .all();
    if (!entries.length) return null;
    const recipes = db
      .select()
      .from(recipe)
      .where(
        inArray(
          recipe.id,
          entries.flatMap((e) => e.recipeId ?? []),
        ),
      )
      .all();
    const lines = db
      .select({ line: recipeIngredient, ingredient })
      .from(recipeIngredient)
      .innerJoin(ingredient, eq(ingredient.id, recipeIngredient.ingredientId))
      .where(
        inArray(
          recipeIngredient.recipeId,
          recipes.map((r) => r.id),
        ),
      )
      .orderBy(asc(recipeIngredient.position))
      .all();
    const ingredients = new Map(
      lines.map((l) => [l.ingredient.id, l.ingredient]),
    );
    const direct = db
      .select()
      .from(ingredient)
      .where(
        inArray(
          ingredient.id,
          entries.flatMap((e) => e.ingredientId ?? []),
        ),
      )
      .all();
    for (const row of direct) ingredients.set(row.id, row);
    return buildList(
      entries.flatMap(({ recipeId, servings }) =>
        recipeId ? [{ recipeId, servings }] : [],
      ),
      recipes.map((r) => ({
        id: r.id,
        servings: r.servings,
        lines: lines
          .filter((l) => l.line.recipeId === r.id)
          .map((l) => ({
            ingredient: l.ingredient,
            quantity: l.line.quantity,
            unit: l.line.unit,
          })),
      })),
      entries.flatMap(({ ingredientId, servings }) =>
        ingredientId
          ? [
              {
                ingredient: ingredients.get(ingredientId)!,
                quantity: servings,
                unit: "g" as const,
              },
            ]
          : [],
      ),
    ).map((item) => ({
      ...item,
      estCostCents: estimateCost(
        item.quantity,
        item.unit,
        ingredients.get(item.ingredientId)!,
      ),
    }));
  };

  const body = (isoWeek: string): ShoppingList | null => {
    const list = listOf(isoWeek);
    if (!list) return null;
    const inPlan = new Set(
      (planned(isoWeek, list.scope) ?? []).map(
        (i) => `${i.ingredientId}/${i.unit}`,
      ),
    );
    const items = rowsOf(list.id).map((row) => ({
      ...asItem(row),
      id: row.id,
      ...(row.ingredientId !== null &&
      (row.purchasedAt || row.actualCostCents !== null) &&
      !inPlan.has(`${row.ingredientId}/${row.unit}`)
        ? { noLongerInPlan: true }
        : {}),
    }));
    const sum = (key: "estCostCents" | "actualCostCents") =>
      items.reduce((n, i) => n + (i.atHome ? 0 : (i[key] ?? 0)), 0);
    return {
      isoWeek,
      generatedAt: list.generatedAt,
      items,
      estimatedCents: sum("estCostCents"),
      actualCents: sum("actualCostCents"),
      excludedCount: items.filter((i) => !i.atHome && i.estCostCents === null)
        .length,
    };
  };

  return new Hono()
    .get("/:isoWeek/preview", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const existing = listOf(isoWeek);
      const scope = GroceryScope.safeParse(
        c.req.query("scope") ?? existing?.scope ?? "week",
      );
      if (!scope.success)
        return c.json(
          apiError("VALIDATION_FAILED", "Invalid grocery scope"),
          400,
        );
      const fresh = planned(isoWeek, scope.data);
      if (!fresh && !existing) return notFound(c, "Plan");
      const old = existing ? rowsOf(existing.id).map(asItem) : [];
      const updated = regenerate(old, fresh ?? []);
      const remainingIds = new Set(updated.map((i) => i.id));
      const oldById = new Map(old.map((item) => [item.id, item]));
      const changed = updated.filter((item) => {
        if (item.id === undefined) return false;
        const before = oldById.get(item.id);
        return (
          before &&
          (before.quantity !== item.quantity ||
            before.estCostCents !== item.estCostCents)
        );
      }).length;
      return c.json({
        mode: existing ? "regenerate" : "create",
        scope: scope.data,
        items: updated.map(
          ({ label, category, quantity, unit, estCostCents, atHome }) => ({
            label,
            category,
            quantity,
            unit,
            estCostCents,
            atHome,
          }),
        ),
        meals: await db.$count(mealEntry, inScope(isoWeek, scope.data)),
        added: updated.filter((i) => i.id === undefined).length,
        changed,
        removed: old.filter((i) => !remainingIds.has(i.id)).length,
        estimatedCents: updated.reduce(
          (sum, i) => sum + (i.atHome ? 0 : (i.estCostCents ?? 0)),
          0,
        ),
      });
    })
    .post("/:isoWeek/generate", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, GenerateInput);
      if ("error" in input) return input.error;
      const existing = listOf(isoWeek);
      const scope = input.data.scope ?? existing?.scope ?? "week";
      const plannedItems = planned(isoWeek, scope);
      if (!plannedItems && !existing) return notFound(c, "Plan");
      const fresh = plannedItems ?? [];
      if (existing && input.data.mode === "create")
        return c.json(
          apiError("CONFLICT", "A list already exists for this week"),
          409,
        );
      const at = now().toISOString();
      db.transaction((tx) => {
        if (!existing) {
          const { id: listId } = tx
            .insert(shoppingList)
            .values({ isoWeek, generatedAt: at, scope })
            .returning({ id: shoppingList.id })
            .get();
          for (const item of fresh)
            tx.insert(shoppingItem)
              .values({ ...item, listId, updatedAt: at })
              .run();
          return;
        }
        tx.update(shoppingList)
          .set({ scope, generatedAt: at })
          .where(eq(shoppingList.id, existing.id))
          .run();
        const old = rowsOf(existing.id).map(asItem);
        const next = regenerate(old, fresh);
        const keep = new Set(next.map((i) => i.id));
        const gone = old.flatMap((o) => (keep.has(o.id) ? [] : [o.id!]));
        if (gone.length)
          tx.delete(shoppingItem).where(inArray(shoppingItem.id, gone)).run();
        for (const item of next) {
          if (item.id === undefined)
            tx.insert(shoppingItem)
              .values({ ...asRow(item), listId: existing.id })
              .run();
          else
            tx.update(shoppingItem)
              .set({
                quantity: item.quantity,
                estCostCents: item.estCostCents,
              })
              .where(eq(shoppingItem.id, item.id))
              .run();
        }
      });
      return c.json(body(isoWeek));
    })
    .get("/:isoWeek", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const list = body(isoWeek);
      return list ? c.json(list) : notFound(c, "Shopping list");
    })
    .post("/:isoWeek/items", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, ShoppingItemInput);
      if ("error" in input) return input.error;
      const list = listOf(isoWeek);
      if (!list) return notFound(c, "Shopping list");
      const { clientId, clientUpdatedAt, ...fields } = input.data;
      return db.transaction((tx) => {
        const row = tx
          .insert(shoppingItem)
          .values({
            ...fields,
            clientId,
            listId: list.id,
            updatedAt: clientUpdatedAt ?? now().toISOString(),
          })
          .onConflictDoNothing({
            target: [shoppingItem.listId, shoppingItem.clientId],
          })
          .returning()
          .get();
        if (row) return c.json(asItem(row), 201);
        const existing = tx
          .select()
          .from(shoppingItem)
          .where(
            and(
              eq(shoppingItem.listId, list.id),
              eq(shoppingItem.clientId, clientId!),
            ),
          )
          .get()!;
        return c.json(asItem(existing), 200);
      });
    })
    .patch("/:isoWeek/items", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, ItemPatchBatch);
      if ("error" in input) return input.error;
      const list = listOf(isoWeek);
      if (!list) return notFound(c, "Shopping list");
      // Last-write-wins per item (AC-8); ids of other weeks or deleted items are skipped.
      const resolved = db.transaction((tx) =>
        input.data.flatMap(({ id, patch, updatedAt }) => {
          const row = tx
            .select()
            .from(shoppingItem)
            .where(
              and(eq(shoppingItem.id, id), eq(shoppingItem.listId, list.id)),
            )
            .get();
          if (!row) return [];
          const stored = asItem(row);
          const incoming = patchShoppingItem(stored, patch, updatedAt);
          const winner = resolveConflict(stored, incoming);
          if (winner !== stored)
            tx.update(shoppingItem)
              .set({
                quantity: winner.quantity,
                actualCostCents: winner.actualCostCents,
                purchasedAt: winner.purchasedAt,
                atHome: winner.atHome ?? false,
                updatedAt: winner.updatedAt,
              })
              .where(eq(shoppingItem.id, id))
              .run();
          return [winner];
        }),
      );
      return c.json(resolved);
    })
    .delete("/:isoWeek/items/:id", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const id = idParam(c);
      const list = listOf(isoWeek);
      const gone =
        id && list
          ? db
              .delete(shoppingItem)
              .where(
                and(eq(shoppingItem.id, id), eq(shoppingItem.listId, list.id)),
              )
              .returning({ id: shoppingItem.id })
              .all()
          : [];
      return gone.length ? c.body(null, 204) : notFound(c, "Item");
    });
}
