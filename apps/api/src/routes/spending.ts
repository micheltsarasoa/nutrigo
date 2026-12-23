import {
  Category,
  isoWeekOf,
  nutritionPerServing,
  type SpendWeek,
  type Unit,
} from "@nutrigo/shared";
import { and, desc, eq, inArray, lte } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import { ingredient, shoppingItem, shoppingList } from "../db/schema.ts";
import { validationFailed } from "./http.ts";

const Query = z.object({
  weeks: z.coerce.number().int().min(1).max(52).default(8),
});

type Line = {
  item: typeof shoppingItem.$inferSelect;
  food: typeof ingredient.$inferSelect | null;
};

/** What a quantity on the list holds. Your own items have no food. */
function nutritionOf({ item, food }: Line) {
  if (!food || item.quantity === null) return null;
  if (item.unit === "piece" && !food.gramsPerUnit) return null;
  const { quantity } = item;
  const unit = item.unit as Unit;
  return nutritionPerServing({
    servings: 1,
    ingredients: [{ ingredient: food, quantity, unit }],
  });
}

const sum = <T>(all: T[], value: (one: T) => number | null | undefined) =>
  all.reduce((total, one) => total + (value(one) ?? 0), 0);

function spendWeek(isoWeek: string, lines: Line[], isPast: boolean): SpendWeek {
  const toBuy = lines.filter(({ item }) => !item.atHome);
  const isPaid = ({ item }: Line) => item.actualCostCents !== null;
  const estimate = ({ item }: Line) => item.estCostCents;
  const paid = toBuy.filter(isPaid);
  return {
    isoWeek,
    estimate: sum(toBuy, estimate),
    paid: sum(paid, ({ item }) => item.actualCostCents),
    unpaid: sum(
      toBuy.filter((l) => !isPaid(l) && (!isPast || l.item.purchasedAt)),
      estimate,
    ),
    // Without an estimate, it can't be over or under it.
    estimateOfPaid: sum(
      paid,
      ({ item }) => item.estCostCents ?? item.actualCostCents,
    ),
    kcal: sum(lines, (line) => nutritionOf(line)?.kcal),
    protein: sum(lines, (line) => nutritionOf(line)?.protein),
    byCategory: Object.fromEntries(
      Category.options.map((category) => [
        category,
        sum(
          toBuy.filter(({ item }) => item.category === category),
          ({ item }) => item.actualCostCents ?? item.estCostCents,
        ),
      ]),
    ) as SpendWeek["byCategory"],
    inProgress: !isPast && toBuy.some(({ item }) => !item.purchasedAt),
  };
}

// SPEC-005 §5 (AC-10): the last weeks that have a list, up to this one, oldest first.
export function spendingRoutes(db: Db, now: () => Date = () => new Date()) {
  return new Hono().get("/", (c) => {
    const query = Query.safeParse(c.req.query());
    if (!query.success) return validationFailed(c, query.error);
    const thisWeek = isoWeekOf(now().toLocaleDateString("en-CA"));
    const lists = db
      .select()
      .from(shoppingList)
      .where(lte(shoppingList.isoWeek, thisWeek))
      .orderBy(desc(shoppingList.isoWeek))
      .limit(query.data.weeks)
      .all()
      .reverse();
    const lines = db
      .select({ item: shoppingItem, food: ingredient })
      .from(shoppingItem)
      .leftJoin(ingredient, eq(ingredient.id, shoppingItem.ingredientId))
      .where(
        and(
          inArray(
            shoppingItem.listId,
            lists.map(({ id }) => id),
          ),
          eq(shoppingItem.removed, false),
        ),
      )
      .all();
    return c.json(
      lists.map(({ id, isoWeek }) =>
        spendWeek(
          isoWeek,
          lines.filter(({ item }) => item.listId === id),
          isoWeek < thisWeek,
        ),
      ),
    );
  });
}
