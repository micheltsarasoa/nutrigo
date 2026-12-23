import type { Db } from "./client.ts";
import data from "./demo.json" with { type: "json" };
import * as t from "./schema.ts";

/** The prototype's clock: every page of design/proposals/ is drawn at this moment. */
export const DEMO_NOW = new Date("2026-10-23T16:10:00");

type Rows<T extends { $inferInsert: unknown }> = T["$inferInsert"][];

/** Fills an empty database with the data shown in design/proposals/. */
export function seedDemo(db: Db) {
  // demo.json holds rows in schema.ts shape; parents come before their children.
  db.insert(t.ingredient)
    .values(data.ingredients as Rows<typeof t.ingredient>)
    .run();
  db.insert(t.recipe)
    .values(data.recipes as Rows<typeof t.recipe>)
    .run();
  db.insert(t.recipeIngredient)
    .values(data.recipeIngredients as Rows<typeof t.recipeIngredient>)
    .run();
  db.insert(t.recipeStep).values(data.recipeSteps).run();
  db.insert(t.recipeTool).values(data.recipeTools).run();
  db.insert(t.planWeek).values(data.weeks).run();
  db.insert(t.mealEntry)
    .values(data.meals as Rows<typeof t.mealEntry>)
    .run();
  db.insert(t.shoppingList)
    .values(data.lists as Rows<typeof t.shoppingList>)
    .run();
  db.insert(t.shoppingItem)
    .values(data.items as Rows<typeof t.shoppingItem>)
    .run();
  db.insert(t.stock)
    .values(data.stock as Rows<typeof t.stock>)
    .run();
  db.insert(t.targets).values(data.targets).run();
  db.insert(t.targetVersion).values(data.targetVersions).run();
}
