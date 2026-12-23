import {
  apiError,
  changedMeals,
  GenerateInput,
  GroceryScope,
  isoWeekOf,
  IsoWeek,
  ItemPatchBatch,
  MealType,
  patchShoppingItem,
  regenerate,
  resolveConflict,
  ShoppingItemInput,
  type GroceryPreview,
  type ItemFood,
  type ListItem,
  type ListProgress,
  type ShoppingItem,
  type ShoppingList,
} from "@nutrigo/shared";
import { and, asc, count, eq, gte, inArray, isNull } from "drizzle-orm";
import { Hono, type Context } from "hono";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  mealEntry,
  type PlannedMeal,
  shoppingItem,
  shoppingList,
} from "../db/schema.ts";
import { idParam, notFound, parseBody } from "./http.ts";
import { itemsFor, mealsByFood, withNames } from "./planned-items.ts";

type List = typeof shoppingList.$inferSelect;
type Row = typeof shoppingItem.$inferSelect;
type Food = typeof ingredient.$inferSelect;

const localDate = (at: Date) => at.toLocaleDateString("en-CA");

const asItem = (row: Row) => ({
  id: row.id,
  ingredientId: row.ingredientId,
  label: row.label,
  category: row.category,
  quantity: row.quantity,
  planQuantity: row.planQuantity,
  unit: row.unit,
  note: row.note,
  estCostCents: row.estCostCents,
  actualCostCents: row.actualCostCents,
  purchasedAt: row.purchasedAt,
  updatedAt: row.updatedAt,
  ...(row.clientId && { clientId: row.clientId }),
  ...(row.atHome && { atHome: true }),
  ...(row.removed && { removed: true }),
});

const asRow = (item: ListItem) => ({
  ingredientId: item.ingredientId,
  label: item.label,
  category: item.category,
  quantity: item.quantity,
  planQuantity: item.planQuantity,
  unit: item.unit,
  note: item.note,
  estCostCents: item.estCostCents,
  actualCostCents: item.actualCostCents,
  purchasedAt: item.purchasedAt,
  atHome: item.atHome ?? false,
  removed: item.removed ?? false,
  updatedAt: item.updatedAt,
});

const asFood = (food: Food): ItemFood => ({
  secondName: food.secondName,
  kcal100g: food.kcal100g,
  defaultUnit: food.defaultUnit,
  gramsPerUnit: food.gramsPerUnit,
  priceCents: food.priceCents,
  pricePackQty: food.pricePackQty,
  pricePackUnit: food.pricePackUnit,
});

const keyOf = (item: { ingredientId: number | null; unit: string | null }) =>
  `${item.ingredientId}/${item.unit}`;

// SPEC-005 §5. What changed in the plan is found at each read, from the plan of now.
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
  const rowsOf = (list: List | undefined) =>
    list
      ? db
          .select()
          .from(shoppingItem)
          .where(eq(shoppingItem.listId, list.id))
          .orderBy(asc(shoppingItem.id))
          .all()
      : [];
  const foodsOf = (items: { ingredientId: number | null }[]) => {
    const ids = items.flatMap((item) => item.ingredientId ?? []);
    const foods = db
      .select()
      .from(ingredient)
      .where(inArray(ingredient.id, ids))
      .all();
    return new Map(foods.map((food) => [food.id, food]));
  };

  /** The planned meals of a week, in order. "remaining" is what is left to eat from today. */
  const mealsOf = (isoWeek: string, scope: GroceryScope = "week") => {
    const { date, slot, recipeId, ingredientId, servings } = mealEntry;
    const order = (meal: PlannedMeal) =>
      `${meal.date} ${MealType.options.indexOf(meal.slot)}`;
    return db
      .select({ date, slot, recipeId, ingredientId, servings })
      .from(mealEntry)
      .where(
        and(
          eq(mealEntry.isoWeek, isoWeek),
          scope === "remaining"
            ? and(gte(date, localDate(now())), isNull(mealEntry.eatenAt))
            : undefined,
        ),
      )
      .orderBy(asc(mealEntry.position), asc(mealEntry.id))
      .all()
      .toSorted((a, b) => order(a).localeCompare(order(b)));
  };

  /** True when the plan asks for other quantities than the list has. */
  function asksForMore(isoWeek: string, rows: Row[]) {
    const { items } = itemsFor(db, isoWeek, mealsOf(isoWeek));
    const planned = new Map(items.map((i) => [keyOf(i), i.quantity]));
    const own = new Set(rows.map(keyOf));
    return (
      items.some((item) => !own.has(keyOf(item))) ||
      rows.some((row) => {
        if (row.ingredientId === null) return false;
        const quantity = planned.get(keyOf(row));
        if (quantity === undefined)
          return !row.purchasedAt && row.actualCostCents === null;
        const before = row.planQuantity ?? row.quantity ?? 0;
        return Math.abs(before - quantity) > 0.05;
      })
    );
  }

  const body = (isoWeek: string): ShoppingList | null => {
    const list = listOf(isoWeek);
    if (!list) return null;
    const rows = rowsOf(list);
    const foods = foodsOf(rows);
    const meals = mealsOf(isoWeek);
    // Older lists have no copy of their plan.
    const planThen = list.plan ?? meals;
    const mealsFor = mealsByFood(
      db,
      planThen.filter(
        (meal) =>
          list.scope === "week" ||
          meal.date >= localDate(new Date(list.generatedAt)),
      ),
    );
    const inPlan = new Set(
      itemsFor(db, isoWeek, mealsOf(isoWeek, list.scope)).items.map(keyOf),
    );
    const items = rows.map((row): ShoppingItem => {
      const food = foods.get(row.ingredientId!);
      const isBought = row.purchasedAt || row.actualCostCents !== null;
      return {
        ...asItem(row),
        ...(food && {
          food: asFood(food),
          meals: mealsFor.get(food.id) ?? [],
          ...(isBought && !inPlan.has(keyOf(row)) && { noLongerInPlan: true }),
        }),
      };
    });
    const toBuy = items.filter((item) => !item.atHome && !item.removed);
    const changed = changedMeals(withNames(db, planThen), withNames(db, meals));
    return {
      isoWeek,
      generatedAt: list.generatedAt,
      items,
      estimatedCents: toBuy.reduce((sum, i) => sum + (i.estCostCents ?? 0), 0),
      actualCents: toBuy.reduce((sum, i) => sum + (i.actualCostCents ?? 0), 0),
      excludedCount: toBuy.filter((i) => i.estCostCents === null).length,
      changedMeals: changed,
      isStale:
        changed.length > 0 ||
        (list.scope === "week" && asksForMore(isoWeek, rows)),
    };
  };

  /** The list brought up to date with the plan. Null without a plan or a list. */
  function build(isoWeek: string, wanted?: GroceryScope) {
    const list = listOf(isoWeek);
    const scope = wanted ?? list?.scope ?? "week";
    const meals = mealsOf(isoWeek, scope);
    if (!meals.length && !list) return null;
    const before = rowsOf(list)
      .filter((row) => !row.removed)
      .map(asItem);
    const { items, estimate } = itemsFor(db, isoWeek, meals);
    return {
      list,
      scope,
      meals,
      before,
      after: regenerate(before, items, estimate),
    };
  }

  return new Hono()
    .get("/", (c) => {
      const lists = db
        .select({
          isoWeek: shoppingList.isoWeek,
          toBuy: count(shoppingItem.id),
          bought: count(shoppingItem.purchasedAt),
        })
        .from(shoppingList)
        .leftJoin(
          shoppingItem,
          and(
            eq(shoppingItem.listId, shoppingList.id),
            eq(shoppingItem.atHome, false),
            eq(shoppingItem.removed, false),
          ),
        )
        .groupBy(shoppingList.isoWeek)
        .orderBy(asc(shoppingList.isoWeek))
        .all();
      return c.json(lists satisfies ListProgress[]);
    })
    .get("/:isoWeek/preview", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const scope = GroceryScope.optional().safeParse(c.req.query("scope"));
      if (!scope.success)
        return c.json(
          apiError("VALIDATION_FAILED", "Invalid grocery scope"),
          400,
        );
      const next = build(isoWeek, scope.data);
      if (!next) return notFound(c, "Plan");
      const { before, after } = next;
      const foods = foodsOf(after);
      const stays = new Set(after.map((item) => item.id));
      const preview: GroceryPreview = {
        mode: next.list ? "regenerate" : "create",
        scope: next.scope,
        items: after.map((item) => {
          const food = foods.get(item.ingredientId!);
          return { ...item, ...(food && { food: asFood(food) }) };
        }),
        meals: next.meals.length,
        added: after.filter((item) => item.id === undefined).length,
        changed: before.filter((old) => {
          const item = after.find((one) => one.id === old.id);
          return (
            item &&
            (item.quantity !== old.quantity ||
              item.estCostCents !== old.estCostCents)
          );
        }).length,
        removed: before.filter((item) => !stays.has(item.id)).length,
        estimatedCents: after.reduce(
          (sum, item) => sum + (item.atHome ? 0 : (item.estCostCents ?? 0)),
          0,
        ),
      };
      return c.json(preview);
    })
    .post("/:isoWeek/generate", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, GenerateInput);
      if ("error" in input) return input.error;
      const next = build(isoWeek, input.data.scope);
      if (!next) return notFound(c, "Plan");
      if (next.list && input.data.mode === "create")
        return c.json(
          apiError("CONFLICT", "A list already exists for this week"),
          409,
        );
      const generatedAt = now().toISOString();
      const plan = mealsOf(isoWeek);
      const values = { isoWeek, generatedAt, scope: next.scope, plan };
      db.transaction((tx) => {
        const { id: listId } = tx
          .insert(shoppingList)
          .values(values)
          .onConflictDoUpdate({ target: shoppingList.isoWeek, set: values })
          .returning()
          .get();
        const stays = new Set(next.after.map((item) => item.id));
        for (const { id } of rowsOf(next.list))
          if (!stays.has(id))
            tx.delete(shoppingItem).where(eq(shoppingItem.id, id)).run();
        for (const item of next.after)
          if (item.id === undefined)
            tx.insert(shoppingItem)
              .values({ ...asRow(item), listId, updatedAt: generatedAt })
              .run();
          else
            tx.update(shoppingItem)
              .set(asRow(item))
              .where(eq(shoppingItem.id, item.id))
              .run();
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
      const isPast = isoWeek < isoWeekOf(localDate(now()));
      const rows = rowsOf(list);
      const foods = foodsOf(rows);
      const items = new Map(rows.map((row) => [row.id, asItem(row)]));
      // Last-write-wins per item (AC-8); ids of other weeks or deleted items are skipped.
      const resolved = db.transaction((tx) =>
        input.data.flatMap(({ id, patch, updatedAt }) => {
          const stored: ListItem | undefined = items.get(id);
          if (!stored) return [];
          const food = isPast ? undefined : foods.get(stored.ingredientId!);
          const winner = resolveConflict(
            stored,
            patchShoppingItem(stored, patch, updatedAt, food),
          );
          if (winner !== stored) {
            items.set(id, winner as ReturnType<typeof asItem>);
            tx.update(shoppingItem)
              .set(asRow(winner))
              .where(eq(shoppingItem.id, id))
              .run();
          }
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
