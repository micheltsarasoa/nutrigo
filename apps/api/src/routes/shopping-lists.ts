import { isDeepStrictEqual } from "node:util";
import {
  addStock,
  apiError,
  canConvert,
  changedMeals,
  GenerateInput,
  grams,
  GroceryScope,
  isoWeekOf,
  IsoWeek,
  ItemPatchBatch,
  lack,
  MealType,
  patchShoppingItem,
  regenerate,
  resolveConflict,
  ShopInput,
  ShoppingItemInput,
  StockRule,
  usualPlace,
  type GroceryPreview,
  type ItemFood,
  type ListItem,
  type ListProgress,
  type ShoppingItem,
  type ShoppingList,
  type StockItem,
  type Unit,
} from "@nutrigo/shared";
import {
  and,
  asc,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
} from "drizzle-orm";
import { Hono, type Context } from "hono";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  mealEntry,
  type PlannedMeal,
  settings,
  shoppingItem,
  shoppingList,
} from "../db/schema.ts";
import { changeStock, readStock, writeStock } from "./fridge.ts";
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
  const today = () => localDate(now());
  /** This week or a next one: its list follows the stock. */
  const isCurrent = (isoWeek: string) => isoWeek >= isoWeekOf(today());
  const subtractsStock = () => db.select().from(settings).get()!.subtractsStock;
  const listOf = (isoWeek: string) =>
    db
      .select()
      .from(shoppingList)
      .where(eq(shoppingList.isoWeek, isoWeek))
      .get();
  /** What is put away shows again once the week is over. */
  const rowsOf = (list: List | undefined) =>
    list
      ? db
          .select()
          .from(shoppingItem)
          .where(
            and(
              eq(shoppingItem.listId, list.id),
              isCurrent(list.isoWeek)
                ? isNull(shoppingItem.putAwayAt)
                : undefined,
            ),
          )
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

  /** The planned meals of a week, in order. */
  const mealsOf = (
    isoWeek: string,
    /** Only those left to eat, from this day on if there is one. */
    left?: { from: string | null },
  ) => {
    const { date, slot, recipeId, ingredientId, servings } = mealEntry;
    const order = (meal: PlannedMeal) =>
      `${meal.date} ${MealType.options.indexOf(meal.slot)}`;
    return db
      .select({ date, slot, recipeId, ingredientId, servings })
      .from(mealEntry)
      .where(
        and(
          eq(mealEntry.isoWeek, isoWeek),
          left && isNull(mealEntry.eatenAt),
          left?.from ? gte(date, left.from) : undefined,
        ),
      )
      .orderBy(asc(mealEntry.position), asc(mealEntry.id))
      .all()
      .toSorted((a, b) => order(a).localeCompare(order(b)));
  };
  /** The meals a list is for. "remaining" is what was left to eat the day it was made. */
  const mealsToBuyFor = (isoWeek: string, scope: GroceryScope, day: string) =>
    scope === "remaining"
      ? mealsOf(isoWeek, { from: day })
      : mealsOf(isoWeek, isCurrent(isoWeek) ? { from: null } : undefined);
  /** What to buy for them, without what is at home. */
  const toBuyFor = (
    isoWeek: string,
    meals: PlannedMeal[],
    list: List | undefined,
  ) =>
    itemsFor(
      db,
      meals,
      isCurrent(isoWeek) && subtractsStock()
        ? { stock: readStock(db), inFull: list?.inFull ?? [] }
        : undefined,
    );
  /** What the whole plan asks for. It doesn't move with the stock or the eaten meals. */
  const needsOf = (isoWeek: string) =>
    Object.fromEntries(
      itemsFor(db, mealsOf(isoWeek)).items.map((item) => [
        keyOf(item),
        item.quantity,
      ]),
    );

  /** True when the plan asks for other quantities than when the list was made. */
  function asksForMore({ isoWeek, needs }: List, rows: Row[]) {
    const planned = needsOf(isoWeek);
    const differs = (before: number, quantity: number | undefined) =>
      Math.abs(before - (quantity ?? 0)) > 0.05;
    if (needs)
      return [
        ...new Set([...Object.keys(needs), ...Object.keys(planned)]),
      ].some((key) => differs(needs[key] ?? 0, planned[key]));
    const own = new Set(rows.map(keyOf));
    return (
      Object.keys(planned).some((key) => !own.has(key)) ||
      rows.some((row) => {
        if (row.ingredientId === null) return false;
        const quantity = planned[keyOf(row)];
        if (quantity === undefined)
          return !row.purchasedAt && row.actualCostCents === null;
        return differs(row.planQuantity ?? row.quantity ?? 0, quantity);
      })
    );
  }
  function changesOf(list: List, rows: Row[]) {
    const meals = mealsOf(list.isoWeek);
    // Older lists have no copy of their plan.
    const changed = changedMeals(
      withNames(db, list.plan ?? meals),
      withNames(db, meals),
    );
    return {
      changedMeals: changed,
      isStale:
        changed.length > 0 ||
        (list.scope === "week" && asksForMore(list, rows)),
    };
  }

  /** Writes the items a list has now, in place of `before`. */
  function saveItems(listId: number, before: Row[], after: ListItem[]) {
    const old = new Map(before.map((row) => [row.id, row]));
    const stays = new Set(after.map((item) => item.id));
    for (const { id } of before)
      if (!stays.has(id))
        db.delete(shoppingItem).where(eq(shoppingItem.id, id)).run();
    for (const item of after) {
      const values = asRow(item);
      if (item.id === undefined)
        db.insert(shoppingItem)
          .values({ ...values, listId })
          .run();
      else if (!isDeepStrictEqual(values, asRow(asItem(old.get(item.id)!))))
        db.update(shoppingItem)
          .set(values)
          .where(eq(shoppingItem.id, item.id))
          .run();
    }
  }

  /** Brings what is left to buy up to date with the stock. What is bought or at home stays. */
  function followStock(list: List) {
    const rows = rowsOf(list);
    const left = rows.filter(
      (row) => !row.removed && !row.atHome && !row.purchasedAt,
    );
    const settled = new Set(
      rows.filter((row) => !left.includes(row)).map(keyOf),
    );
    const day = localDate(new Date(list.generatedAt));
    const meals = mealsToBuyFor(list.isoWeek, list.scope, day);
    const { items, estimate } = toBuyFor(list.isoWeek, meals, list);
    const fresh = items.filter((item) => !settled.has(keyOf(item)));
    saveItems(list.id, left, regenerate(left.map(asItem), fresh, estimate));
  }
  /** The same when the owner asked for it: the plan of now counts too. */
  function rebuild(isoWeek: string) {
    const values = { plan: mealsOf(isoWeek), needs: needsOf(isoWeek) };
    const list = db
      .update(shoppingList)
      .set(values)
      .where(eq(shoppingList.isoWeek, isoWeek))
      .returning()
      .get()!;
    followStock(list);
  }

  const lastShopOf = (listId: number) => {
    const away = db
      .select()
      .from(shoppingItem)
      .where(
        and(eq(shoppingItem.listId, listId), isNotNull(shoppingItem.putAwayAt)),
      )
      .all();
    const at = away
      .map((row) => row.putAwayAt!)
      .sort()
      .at(-1);
    const last = away.filter((row) => row.putAwayAt === at);
    if (!last.length) return null;
    return {
      items: last.length,
      cents: last.reduce(
        (sum, row) => sum + (row.actualCostCents ?? row.estCostCents ?? 0),
        0,
      ),
    };
  };

  const body = (isoWeek: string): ShoppingList | null => {
    const list = listOf(isoWeek);
    if (!list) return null;
    const changes = changesOf(list, rowsOf(list));
    // A list made before the stock existed waits for the owner (ADR-0021).
    const follows = isCurrent(isoWeek) && list.needs !== null;
    if (follows && !changes.isStale) db.transaction(() => followStock(list));
    const rows = rowsOf(list);
    const foods = foodsOf(rows);
    const day = localDate(new Date(list.generatedAt));
    const mealsFor = mealsByFood(
      db,
      follows && !changes.isStale
        ? mealsToBuyFor(isoWeek, list.scope, day)
        : (list.plan ?? mealsOf(isoWeek)).filter(
            (meal) => list.scope === "week" || meal.date >= day,
          ),
    );
    const planned = needsOf(isoWeek);
    const items = rows.map((row): ShoppingItem => {
      const food = foods.get(row.ingredientId!);
      const isBought = row.purchasedAt || row.actualCostCents !== null;
      return {
        ...asItem(row),
        ...(food && {
          food: asFood(food),
          meals: mealsFor.get(food.id) ?? [],
          ...(isBought && !(keyOf(row) in planned) && { noLongerInPlan: true }),
        }),
      };
    });
    const toBuy = items.filter((item) => !item.atHome && !item.removed);
    return {
      isoWeek,
      generatedAt: list.generatedAt,
      items,
      estimatedCents: toBuy.reduce((sum, i) => sum + (i.estCostCents ?? 0), 0),
      actualCents: toBuy.reduce((sum, i) => sum + (i.actualCostCents ?? 0), 0),
      excludedCount: toBuy.filter((i) => i.estCostCents === null).length,
      ...changes,
      ...(isCurrent(isoWeek) && {
        stock: {
          subtracts: follows && subtractsStock(),
          inFull: list.inFull,
          lastShop: lastShopOf(list.id),
        },
      }),
    };
  };

  /** The list brought up to date with the plan. Null without a plan or a list. */
  function build(isoWeek: string, wanted?: GroceryScope) {
    const list = listOf(isoWeek);
    const scope = wanted ?? list?.scope ?? "week";
    const meals = mealsToBuyFor(isoWeek, scope, today());
    if (!meals.length && !list) return null;
    // What is at home is in the stock, except on a list made before it existed.
    const isInStock = (row: Row) =>
      row.atHome && list!.needs !== null && isCurrent(isoWeek);
    const before = rowsOf(list)
      .filter((row) => !row.removed && !isInStock(row))
      .map(asItem);
    const { items, savedCents, estimate } = toBuyFor(isoWeek, meals, list);
    return {
      list,
      scope,
      meals,
      before,
      savedCents,
      after: regenerate(before, items, estimate),
    };
  }

  /** "At home" puts the item in the stock, in its usual place. Not at home any more: out of it. */
  function moveHome(old: ListItem, next: ListItem, food: Food | undefined) {
    if (!food || !canConvert(old.unit as Unit, food)) return;
    const weigh = ({ atHome, quantity, unit }: ListItem) =>
      atHome ? grams(quantity!, unit as Unit, food) : 0;
    const more = weigh(next) - weigh(old);
    if (!more) return;
    const place = usualPlace(food.category);
    const item = { ingredientId: food.id, place, grams: more, useBy: null };
    const isThere = (one: StockItem) =>
      one.ingredientId === food.id && one.place === place;
    writeStock(
      db,
      more > 0
        ? addStock(readStock(db), item)
        : readStock(db).flatMap((one) => {
            if (!isThere(one)) return one;
            const rest = lack(one.grams, -more);
            return rest ? { ...one, grams: rest } : [];
          }),
    );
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
        meals: (next.scope === "week" ? mealsOf(isoWeek) : next.meals).length,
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
        savedCents: next.savedCents,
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
      const values = {
        isoWeek,
        generatedAt,
        scope: next.scope,
        plan: mealsOf(isoWeek),
        needs: needsOf(isoWeek),
      };
      db.transaction(() => {
        const { id: listId } = db
          .insert(shoppingList)
          .values(values)
          .onConflictDoUpdate({ target: shoppingList.isoWeek, set: values })
          .returning()
          .get();
        saveItems(
          listId,
          rowsOf(next.list),
          next.after.map((item) => ({
            ...item,
            updatedAt: item.id === undefined ? generatedAt : item.updatedAt,
          })),
        );
      });
      return c.json(body(isoWeek));
    })
    .get("/:isoWeek", (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const list = body(isoWeek);
      return list ? c.json(list) : notFound(c, "Shopping list");
    })
    .put("/:isoWeek/stock", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, StockRule);
      if ("error" in input) return input.error;
      const list = listOf(isoWeek);
      if (!list) return notFound(c, "Shopping list");
      const { subtracts, inFull } = input.data;
      db.transaction(() => {
        db.update(settings).set({ subtractsStock: subtracts }).run();
        db.update(shoppingList)
          .set({ inFull })
          .where(eq(shoppingList.id, list.id))
          .run();
        rebuild(isoWeek);
      });
      return c.json(body(isoWeek));
    })
    .put("/:isoWeek/shop", async (c) => {
      const isoWeek = weekParam(c);
      if (!isoWeek) return badWeek(c);
      const input = await parseBody(c, ShopInput);
      if ("error" in input) return input.error;
      const list = listOf(isoWeek);
      if (!list) return notFound(c, "Shopping list");
      const { itemIds, isPutAway, change, inFull } = input.data;
      const isInShop = and(
        eq(shoppingItem.listId, list.id),
        inArray(shoppingItem.id, itemIds),
        isNotNull(shoppingItem.purchasedAt),
        isPutAway
          ? isNull(shoppingItem.putAwayAt)
          : isNotNull(shoppingItem.putAwayAt),
      );
      const ready = db.select().from(shoppingItem).where(isInShop).all();
      if (ready.length < new Set(itemIds).size)
        return c.json(
          apiError("CONFLICT", "The list changed since it was opened"),
          409,
        );
      return db.transaction(() => {
        if (change && !changeStock(db, change))
          return notFound(c, "Ingredient");
        db.update(shoppingItem)
          .set({ putAwayAt: isPutAway ? now().toISOString() : null })
          .where(isInShop)
          .run();
        db.update(shoppingList)
          .set({ inFull })
          .where(eq(shoppingList.id, list.id))
          .run();
        rebuild(isoWeek);
        return c.json(body(isoWeek));
      });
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
      const isPast = !isCurrent(isoWeek);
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
            if (!isPast)
              moveHome(stored, winner, foods.get(stored.ingredientId!));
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
