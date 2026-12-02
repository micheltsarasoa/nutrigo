import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { IsoWeek, nutritionPerServing } from "@nutrigo/shared";
import { Hono } from "hono";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import { ingredient, shoppingItem, shoppingList } from "../db/schema.ts";
import { validationFailed } from "./http.ts";

const Query = z.object({
  weeks: z.coerce.number().int().min(1).max(52).default(8),
});

// SPEC-005 §5 (AC-10): the N most recent weeks that have a list, oldest first.
// By category, an item counts at its actual price when known, else its estimate.
export function spendingRoutes(db: Db) {
  const recentWeeks = (count: number) =>
    db
      .select({ isoWeek: shoppingList.isoWeek })
      .from(shoppingList)
      .orderBy(desc(shoppingList.isoWeek))
      .limit(count)
      .all()
      .map((row) => row.isoWeek);

  return new Hono()
    .get("/details/:isoWeek", (c) => {
      const isoWeek = IsoWeek.safeParse(c.req.param("isoWeek"));
      if (!isoWeek.success) return validationFailed(c, isoWeek.error);
      const weeks = recentWeeks(8).reverse();
      const rows = db
        .select({
          week: shoppingList.isoWeek,
          item: shoppingItem,
          food: ingredient,
        })
        .from(shoppingItem)
        .innerJoin(shoppingList, eq(shoppingList.id, shoppingItem.listId))
        .leftJoin(ingredient, eq(ingredient.id, shoppingItem.ingredientId))
        .where(
          inArray(shoppingList.isoWeek, [...new Set([...weeks, isoWeek.data])]),
        )
        .all();
      const biggest = rows
        .filter(({ week, item }) => week === isoWeek.data && !item.atHome)
        .flatMap(({ item }) => {
          const cents = item.actualCostCents ?? item.estCostCents;
          return cents === null
            ? []
            : [
                {
                  label: item.label,
                  cents,
                  paid: item.actualCostCents !== null,
                },
              ];
        })
        .sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label))
        .slice(0, 6);
      return c.json({
        biggest,
        weeks: weeks.map((week) => {
          let totalCents = 0;
          let estimatedCount = 0;
          let paidCents = 0;
          let estimateOfPaidCents = 0;
          let kcal = 0;
          let protein = 0;
          for (const { item, food } of rows.filter(
            (row) => row.week === week,
          )) {
            if (!item.atHome) {
              totalCents += item.actualCostCents ?? item.estCostCents ?? 0;
              if (item.actualCostCents === null && item.estCostCents !== null)
                estimatedCount++;
              if (item.actualCostCents !== null && item.estCostCents !== null) {
                paidCents += item.actualCostCents;
                estimateOfPaidCents += item.estCostCents;
              }
            }
            if (
              food &&
              item.quantity !== null &&
              item.unit &&
              (item.unit !== "piece" || food.gramsPerUnit)
            ) {
              const value = nutritionPerServing({
                servings: 1,
                ingredients: [
                  {
                    ingredient: food,
                    quantity: item.quantity,
                    unit: item.unit,
                  },
                ],
              });
              kcal += value.kcal;
              protein += value.protein;
            }
          }
          return {
            isoWeek: week,
            totalCents,
            estimatedCount,
            paidCents,
            estimateOfPaidCents,
            kcal,
            protein,
          };
        }),
      });
    })
    .get("/", (c) => {
      const query = Query.safeParse(c.req.query());
      if (!query.success) return validationFailed(c, query.error);
      const recent = recentWeeks(query.data.weeks);
      if (!recent.length) return c.json({ weeks: [], byCategory: [] });
      const inRecent = inArray(shoppingList.isoWeek, recent);
      const weeks = db
        .select({
          isoWeek: shoppingList.isoWeek,
          estimatedCents: sql<number>`coalesce(sum(${shoppingItem.estCostCents}), 0)`,
          actualCents: sql<number>`coalesce(sum(${shoppingItem.actualCostCents}), 0)`,
        })
        .from(shoppingList)
        .leftJoin(
          shoppingItem,
          and(
            eq(shoppingItem.listId, shoppingList.id),
            eq(shoppingItem.atHome, false),
          ),
        )
        .where(inRecent)
        .groupBy(shoppingList.isoWeek)
        .orderBy(shoppingList.isoWeek)
        .all();
      const cents = sql<number>`sum(coalesce(${shoppingItem.actualCostCents}, ${shoppingItem.estCostCents}, 0))`;
      const byCategory = db
        .select({ category: shoppingItem.category, cents })
        .from(shoppingItem)
        .innerJoin(shoppingList, eq(shoppingList.id, shoppingItem.listId))
        .where(and(inRecent, eq(shoppingItem.atHome, false)))
        .groupBy(shoppingItem.category)
        .having(gt(cents, 0))
        .orderBy(desc(cents), shoppingItem.category)
        .all();
      return c.json({ weeks, byCategory });
    });
}
