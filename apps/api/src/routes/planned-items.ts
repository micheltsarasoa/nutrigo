import {
  buildList,
  type BuiltItem,
  canConvert,
  estimateCost,
  type FreshItem,
  type FridgeMeal,
  grams,
  inStock,
  type ItemMeal,
  lack,
  type StockItem,
  type Unit,
} from "@nutrigo/shared";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import {
  ingredient,
  type PlannedMeal,
  recipe,
  recipeIngredient,
  shoppingItem,
  shoppingList,
} from "../db/schema.ts";

type Food = typeof ingredient.$inferSelect;

/** The recipes and ingredients of some planned meals. */
function dishesOf(db: Db, meals: PlannedMeal[]) {
  const recipeIds = meals.flatMap((meal) => meal.recipeId ?? []);
  const recipes = db
    .select()
    .from(recipe)
    .where(inArray(recipe.id, recipeIds))
    .all();
  const lines = db
    .select({ line: recipeIngredient, food: ingredient })
    .from(recipeIngredient)
    .innerJoin(ingredient, eq(ingredient.id, recipeIngredient.ingredientId))
    .where(inArray(recipeIngredient.recipeId, recipeIds))
    .orderBy(asc(recipeIngredient.position))
    .all();
  const planned = db
    .select()
    .from(ingredient)
    .where(
      inArray(
        ingredient.id,
        meals.flatMap((meal) => meal.ingredientId ?? []),
      ),
    )
    .all();
  return {
    recipes: new Map(recipes.map((r) => [r.id, r])),
    lines,
    foods: new Map(
      [...lines.map((l) => l.food), ...planned].map((f) => [f.id, f]),
    ),
  };
}

/** The estimate of a quantity of an ingredient, with its price of now. */
export const priceOf =
  (foods: Map<number, Food>) =>
  ({
    ingredientId,
    quantity,
    unit,
  }: Pick<FreshItem, "ingredientId" | "quantity" | "unit">) => {
    const food = foods.get(ingredientId!);
    return food && quantity !== null
      ? estimateCost(quantity, unit as Unit, food)
      : null;
  };

/** The items some planned meals need, with their estimate. */
export function itemsFor(
  db: Db,
  meals: PlannedMeal[],
  /** What is at home, to leave out. The foods of `inFull` are bought anyway. */
  home: { stock: StockItem[]; inFull: number[] } = { stock: [], inFull: [] },
) {
  const { recipes, lines, foods } = dishesOf(db, meals);
  const estimate = priceOf(foods);
  const all = buildList(
    meals.flatMap(({ recipeId, servings }) =>
      recipeId ? { recipeId, servings } : [],
    ),
    [...recipes.values()].map(({ id, servings }) => ({
      id,
      servings,
      lines: lines
        .filter(({ line }) => line.recipeId === id)
        .map(({ line, food }) => ({ ...line, ingredient: food })),
    })),
    meals.flatMap(({ ingredientId, servings }) =>
      ingredientId
        ? {
            ingredient: foods.get(ingredientId)!,
            quantity: servings,
            unit: "g",
          }
        : [],
    ),
  );
  // A food can be on two lines, in units that don't convert.
  const left = new Map<number, number>();
  const toBuy = all.flatMap((item) => {
    const { ingredientId: id, quantity, unit } = item;
    const food = foods.get(id)!;
    if (home.inFull.includes(id) || !canConvert(unit, food)) return item;
    const have = left.get(id) ?? inStock(home.stock, id);
    if (!have) return item;
    const need = grams(quantity, unit, food);
    left.set(id, Math.max(0, have - need));
    const short = lack(need, have);
    return short ? { ...item, quantity: short / grams(1, unit, food) } : [];
  });
  const priced = (some: BuiltItem[]) =>
    some.map((item) => ({ ...item, estCostCents: estimate(item) }));
  const costOf = (some: BuiltItem[]) =>
    some.reduce((sum, item) => sum + (estimate(item) ?? 0), 0);
  return {
    items: priced(toBuy),
    savedCents: costOf(all) - costOf(toBuy),
    estimate,
  };
}

const asDish = (dish: typeof recipe.$inferSelect) => ({
  id: dish.id,
  name: dish.name,
  drawing: dish.drawing,
  mealType: dish.mealTypes[0]!,
  servings: dish.servings,
});

/** What each meal needs, in grams. A piece without a weight is left out. */
export function gramsByMeal(
  db: Db,
  meals: PlannedMeal[],
): Pick<FridgeMeal, "recipe" | "foods">[] {
  const { recipes, lines } = dishesOf(db, meals);
  return meals.map(({ recipeId, ingredientId, servings }) => {
    const dish = recipes.get(recipeId!);
    if (!dish)
      return {
        recipe: null,
        foods: ingredientId ? [{ ingredientId, grams: servings }] : [],
      };
    return {
      recipe: asDish(dish),
      foods: lines
        .filter(
          ({ line, food }) =>
            line.recipeId === recipeId && canConvert(line.unit, food),
        )
        .map(({ line, food }) => ({
          ingredientId: food.id,
          grams:
            (grams(line.quantity, line.unit, food) * servings) / dish.servings,
        })),
    };
  });
}

/** The planned meals that need each ingredient, in the order of the week. */
export function mealsByFood(db: Db, meals: PlannedMeal[]) {
  const { recipes, lines } = dishesOf(db, meals);
  const byFood = new Map<number, ItemMeal[]>();
  const add = (foodId: number, meal: ItemMeal) =>
    byFood.set(foodId, [...(byFood.get(foodId) ?? []), meal]);
  for (const { date, slot, servings, recipeId, ingredientId } of meals) {
    const meal = { date, slot, servings };
    if (ingredientId)
      add(ingredientId, {
        ...meal,
        recipe: null,
        quantity: servings,
        unit: "g",
      });
    const dish = recipes.get(recipeId!);
    if (!dish) continue;
    for (const { line } of lines)
      if (line.recipeId === recipeId)
        add(line.ingredientId, {
          ...meal,
          recipe: asDish(dish),
          quantity: (line.quantity * servings) / dish.servings,
          unit: line.unit,
        });
  }
  return byFood;
}

/** "Dahl", or "Riz 120 g" for an ingredient planned on its own. */
export function withNames(db: Db, meals: PlannedMeal[]) {
  const { recipes, foods } = dishesOf(db, meals);
  return meals.map(({ date, slot, recipeId, ingredientId, servings }) => ({
    date,
    slot,
    name: recipeId
      ? (recipes.get(recipeId)?.name ?? "A deleted recipe")
      : `${foods.get(ingredientId!)?.name ?? "A deleted ingredient"} ${servings} g`,
  }));
}

/** A new price changes the estimates of this week and the next ones. Past weeks don't move (D3). */
export function repriceLists(db: Db, food: Food, thisWeek: string) {
  const rows = db
    .select({ item: shoppingItem })
    .from(shoppingItem)
    .innerJoin(shoppingList, eq(shoppingList.id, shoppingItem.listId))
    .where(
      and(
        eq(shoppingItem.ingredientId, food.id),
        gte(shoppingList.isoWeek, thisWeek),
      ),
    )
    .all();
  const estimate = priceOf(new Map([[food.id, food]]));
  for (const { item } of rows)
    db.update(shoppingItem)
      .set({ estCostCents: estimate(item) })
      .where(eq(shoppingItem.id, item.id))
      .run();
}
