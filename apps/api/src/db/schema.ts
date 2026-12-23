import type {
  Category,
  Difficulty,
  ItemUnit,
  MealType,
  Place,
  Source,
  Unit,
} from "@nutrigo/shared";
import { sql } from "drizzle-orm";
import {
  check,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const ciqualFood = sqliteTable("ciqual_food", {
  externalId: text("external_id").primaryKey(),
  name: text("name").notNull(),
  searchName: text("search_name").notNull(),
  category: text("category").$type<Category>().notNull(),
  kcal100g: real("kcal_100g"),
  carbs100g: real("carbs_100g"),
  protein100g: real("protein_100g"),
  fat100g: real("fat_100g"),
  fibre100g: real("fibre_100g"),
  sugars100g: real("sugars_100g"),
  sodiumMg100g: real("sodium_mg_100g"),
});

// /api/health reads it to prove migrations ran (SPEC-001 §6).
export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// data-model.md. Tags wait for a tag filter (SPEC-002 §10). The price is per pack (SPEC-005 §6); its CHECKs are column-level in migration 0005.
export const ingredient = sqliteTable(
  "ingredient",
  {
    id: integer("id").primaryKey(),
    name: text("name").notNull(),
    secondName: text("second_name"),
    category: text("category").$type<Category>().notNull(),
    source: text("source").$type<Source>().notNull(),
    externalId: text("external_id"),
    kcal100g: real("kcal_100g").notNull(),
    carbs100g: real("carbs_100g").notNull(),
    protein100g: real("protein_100g").notNull(),
    fat100g: real("fat_100g").notNull(),
    fibre100g: real("fibre_100g"),
    sugars100g: real("sugars_100g"),
    sodiumMg100g: real("sodium_mg_100g"),
    defaultUnit: text("default_unit").$type<Unit>().notNull(),
    gramsPerUnit: real("grams_per_unit"),
    portionG: real("portion_g"),
    priceCents: integer("price_cents"),
    pricePackQty: real("price_pack_qty"),
    pricePackUnit: text("price_pack_unit").$type<Unit>(),
    archivedAt: text("archived_at"),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    // A hidden ingredient frees its name (ADR-0020).
    uniqueIndex("ingredient_name_unique")
      .on(t.name)
      .where(sql`${t.archivedAt} is null`),
  ],
);

export const recipe = sqliteTable(
  "recipe",
  {
    id: integer("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    // The first one gives the colour.
    mealTypes: text("meal_types", { mode: "json" })
      .$type<MealType[]>()
      .notNull(),
    isVeggie: integer("is_veggie", { mode: "boolean" })
      .notNull()
      .default(false),
    servings: integer("servings").notNull(),
    difficulty: text("difficulty").$type<Difficulty>(),
    prepMin: integer("prep_min"),
    cookMin: integer("cook_min"),
    rating: integer("rating"),
    notesMd: text("notes_md"),
    photoPath: text("photo_path"),
    drawing: text("drawing"),
    // "Mark cooked", when the meal wasn't planned.
    lastCooked: text("last_cooked"),
    archivedAt: text("archived_at"),
    favourite: integer("favourite", { mode: "boolean" })
      .notNull()
      .default(false),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [check("servings_positive", sql`${t.servings} > 0`)],
);

export const recipeIngredient = sqliteTable(
  "recipe_ingredient",
  {
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredient.id, { onDelete: "restrict" }),
    quantity: real("quantity").notNull(),
    unit: text("unit").$type<Unit>().notNull(),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.recipeId, t.ingredientId] }),
    check("quantity_positive", sql`${t.quantity} > 0`),
  ],
);

export const recipeStep = sqliteTable("recipe_step", {
  id: integer("id").primaryKey(),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipe.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
});

export const recipeTool = sqliteTable("recipe_tool", {
  id: integer("id").primaryKey(),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipe.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  name: text("name").notNull(),
});

// One row (SPEC-008 §6). All S1/S3/S5 columns now, so there's one settings migration.
export const settings = sqliteTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    locale: text("locale").notNull().default("fr-FR"),
    sourceCiqual: integer("source_ciqual").notNull().default(1),
    sourceOff: integer("source_off").notNull().default(1),
    aiProvider: text("ai_provider").notNull().default("anthropic"),
    aiModel: text("ai_model"),
    aiMonthlyCapCents: integer("ai_monthly_cap_cents"),
    /** The grocery lists leave out what is at home. */
    subtractsStock: integer("subtracts_stock", { mode: "boolean" })
      .notNull()
      .default(true),
  },
  (t) => [check("single_row", sql`${t.id} = 1`)],
);

// SPEC-003 §6. A plan_week row is created lazily on the first entry; the eaten columns arrive with SPEC-004.
export const planWeek = sqliteTable("plan_week", {
  isoWeek: text("iso_week").primaryKey(),
});

export const mealEntry = sqliteTable(
  "meal_entry",
  {
    id: integer("id").primaryKey(),
    isoWeek: text("iso_week")
      .notNull()
      .references(() => planWeek.isoWeek, { onDelete: "cascade" }),
    date: text("date").notNull(),
    slot: text("slot").$type<MealType>().notNull(),
    recipeId: integer("recipe_id").references(() => recipe.id, {
      onDelete: "restrict",
    }),
    ingredientId: integer("ingredient_id").references(() => ingredient.id, {
      onDelete: "restrict",
    }),
    servings: real("servings").notNull(),
    position: integer("position").notNull(),
    eatenServings: real("eaten_servings"),
    eatenAt: text("eaten_at"),
  },
  (t) => [
    check("meal_servings_positive", sql`${t.servings} > 0`),
    check(
      "meal_one_food",
      sql`(${t.recipeId} is null) != (${t.ingredientId} is null)`,
    ),
    check(
      "meal_slot",
      sql`${t.slot} in ('breakfast', 'lunch', 'snack', 'dinner')`,
    ),
  ],
);

// One row (SPEC-004 §6, data-model.md): the daily targets. Macros are NULL when cleared.
export const targets = sqliteTable(
  "targets",
  {
    id: integer("id").primaryKey().default(1),
    kcal: real("kcal").notNull(),
    carbsG: real("carbs_g"),
    proteinG: real("protein_g"),
    fatG: real("fat_g"),
  },
  (t) => [check("targets_single_row", sql`${t.id} = 1`)],
);

/** No kcal: the targets were cleared. */
export const targetVersion = sqliteTable("target_version", {
  id: integer("id").primaryKey(),
  savedAt: text("saved_at").notNull(),
  kcal: real("kcal"),
  carbsG: real("carbs_g"),
  proteinG: real("protein_g"),
  fatG: real("fat_g"),
  note: text("note"),
});

/** A meal of the plan a list was built from. */
export type PlannedMeal = Pick<
  typeof mealEntry.$inferSelect,
  "date" | "slot" | "recipeId" | "ingredientId" | "servings"
>;

// SPEC-005 §6. `plan` is a copy of the week's meals when the list was built, to say what changed since.
export const shoppingList = sqliteTable("shopping_list", {
  id: integer("id").primaryKey(),
  isoWeek: text("iso_week")
    .notNull()
    .unique()
    .references(() => planWeek.isoWeek, { onDelete: "cascade" }),
  generatedAt: text("generated_at").notNull(),
  scope: text("scope").$type<"week" | "remaining">().notNull().default("week"),
  plan: text("plan", { mode: "json" }).$type<PlannedMeal[]>(),
  /** What the whole plan asked for, by food and unit. Null: made before the stock existed. */
  needs: text("needs", { mode: "json" }).$type<Record<string, number>>(),
  /** The foods to buy in full, whatever is at home. */
  inFull: text("in_full", { mode: "json" })
    .$type<number[]>()
    .notNull()
    .default([]),
});

// ingredient_id is NULL for the owner's own items; quantity and unit are optional there.
// Money is integer cents. `quantity` is what to buy, `plan_quantity` what the plan asks for.
// A removed item stays until the next generation, so the removal can be undone.
export const shoppingItem = sqliteTable(
  "shopping_item",
  {
    id: integer("id").primaryKey(),
    listId: integer("list_id")
      .notNull()
      .references(() => shoppingList.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id").references(() => ingredient.id, {
      onDelete: "restrict",
    }),
    label: text("label").notNull(),
    category: text("category").$type<Category>().notNull(),
    quantity: real("quantity"),
    planQuantity: real("plan_quantity"),
    unit: text("unit").$type<ItemUnit>(),
    note: text("note"),
    estCostCents: integer("est_cost_cents"),
    actualCostCents: integer("actual_cost_cents"),
    purchasedAt: text("purchased_at"),
    clientId: text("client_id"),
    atHome: integer("at_home", { mode: "boolean" }).notNull().default(false),
    removed: integer("removed", { mode: "boolean" }).notNull().default(false),
    /** Bought and put away: it is in the stock now, and off the list until the week is over. */
    putAwayAt: text("put_away_at"),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("shopping_item_list_client").on(t.listId, t.clientId),
    check(
      "item_quantity_positive",
      sql`${t.quantity} is null or ${t.quantity} > 0`,
    ),
    check(
      "item_est_cost_valid",
      sql`${t.estCostCents} is null or ${t.estCostCents} >= 0`,
    ),
    check(
      "item_actual_cost_valid",
      sql`${t.actualCostCents} is null or ${t.actualCostCents} >= 0`,
    ),
  ],
);

const PLACE_CHECK = sql`place in ('fridge', 'freezer', 'pantry')`;

/** What is at home (ADR-0021). One amount and one date per food and place, and no row when it is finished. */
export const stock = sqliteTable(
  "stock",
  {
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredient.id, { onDelete: "cascade" }),
    place: text("place").$type<Place>().notNull(),
    grams: real("grams").notNull(),
    useBy: text("use_by"),
  },
  (t) => [
    primaryKey({ columns: [t.ingredientId, t.place] }),
    check("stock_grams_positive", sql`${t.grams} > 0`),
    check("stock_place", PLACE_CHECK),
  ],
);

/**
 * What an eaten meal took from the stock, to put it back. No foreign key to the meal:
 * Undo and some changes replace a meal_entry row by one with the same id.
 */
export const stockUse = sqliteTable(
  "stock_use",
  {
    mealEntryId: integer("meal_entry_id").notNull(),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredient.id, { onDelete: "cascade" }),
    place: text("place").$type<Place>().notNull(),
    grams: real("grams").notNull(),
    useBy: text("use_by"),
  },
  (t) => [
    primaryKey({ columns: [t.mealEntryId, t.ingredientId, t.place] }),
    check("stock_use_grams_positive", sql`${t.grams} > 0`),
    check("stock_use_place", PLACE_CHECK),
  ],
);
