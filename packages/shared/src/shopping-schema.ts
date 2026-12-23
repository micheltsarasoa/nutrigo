import { z } from "zod";
import { Category, MealType, Unit } from "./recipes.ts";

// SPEC-005 §5. JSON is camelCase; money is integer cents.
const cents = z.number().int().min(0);

export const GroceryScope = z.enum(["week", "remaining"]);
export type GroceryScope = z.infer<typeof GroceryScope>;
export const GenerateInput = z.object({
  mode: z.enum(["create", "regenerate"]),
  scope: GroceryScope.optional(),
});
export type GenerateInput = z.infer<typeof GenerateInput>;

/** The owner's own items can also count packs. */
export const ItemUnit = z.enum([...Unit.options, "pack"]);
export type ItemUnit = z.infer<typeof ItemUnit>;

/** What the list needs to know about an item's ingredient: kcal, pieces and packs come from it. */
export const ItemFood = z.object({
  secondName: z.string().nullable(),
  kcal100g: z.number(),
  defaultUnit: Unit,
  gramsPerUnit: z.number().nullable(),
  priceCents: cents.nullable(),
  pricePackQty: z.number().nullable(),
  pricePackUnit: Unit.nullable(),
});
export type ItemFood = z.infer<typeof ItemFood>;

/** A planned meal that needs an item, and how much of it. */
export const ItemMeal = z.object({
  date: z.string(),
  slot: MealType,
  /** Null when the ingredient is planned on its own. */
  recipe: z
    .object({
      id: z.number().int(),
      name: z.string(),
      drawing: z.string().nullable(),
      mealType: MealType,
      servings: z.number(),
    })
    .nullable(),
  servings: z.number(),
  quantity: z.number(),
  unit: Unit,
});
export type ItemMeal = z.infer<typeof ItemMeal>;

export const ShoppingItemInput = z.object({
  label: z.string().trim().min(1).max(100),
  category: Category,
  quantity: z.number().positive().nullish(),
  unit: ItemUnit.nullish(),
  note: z.string().trim().max(200).nullish(),
  /** The owner's price for the lot. */
  estCostCents: cents.nullish(),
  clientId: z.uuid().optional(),
  clientUpdatedAt: z.iso.datetime().optional(),
});
export type ShoppingItemInput = z.infer<typeof ShoppingItemInput>;

export const ShoppingItem = z.object({
  id: z.number().int(),
  ingredientId: z.number().int().nullable(),
  label: z.string(),
  category: Category,
  quantity: z.number().nullable(),
  unit: ItemUnit.nullable(),
  /** What the plan asks for: `quantity` differs once the owner changed it. */
  planQuantity: z.number().nullish(),
  note: z.string().nullish(),
  estCostCents: cents.nullable(),
  actualCostCents: cents.nullable(),
  purchasedAt: z.string().nullable(),
  updatedAt: z.string(),
  clientId: z.uuid().optional(),
  noLongerInPlan: z.boolean().optional(),
  atHome: z.boolean().optional(),
  /** Taken off the list; it can come back until the next generation. */
  removed: z.boolean().optional(),
  food: ItemFood.optional(),
  meals: z.array(ItemMeal).optional(),
});
export type ShoppingItem = z.infer<typeof ShoppingItem>;

export const ItemPatch = z.object({
  purchased: z.boolean().optional(),
  actualCostCents: cents.nullable().optional(),
  quantity: z.number().positive().optional(),
  atHome: z.boolean().optional(),
  removed: z.boolean().optional(),
  // The rest changes the owner's own items only.
  label: ShoppingItemInput.shape.label.optional(),
  category: Category.optional(),
  unit: ItemUnit.optional(),
  note: ShoppingItemInput.shape.note,
  estCostCents: cents.nullable().optional(),
});
export type ItemPatch = z.infer<typeof ItemPatch>;
export const ItemPatchBatch = z.array(
  z.object({
    id: z.number().int(),
    patch: ItemPatch,
    updatedAt: z.string().refine((d) => !Number.isNaN(Date.parse(d))),
  }),
);
export type ItemPatchBatch = z.infer<typeof ItemPatchBatch>;

/** A planned meal that isn't the same since the list was built, with the names of its dishes. */
export const ChangedMeal = z.object({
  date: z.string(),
  slot: MealType,
  before: z.array(z.string()),
  after: z.array(z.string()),
});
export type ChangedMeal = z.infer<typeof ChangedMeal>;

/** PUT /shopping-lists/:week/stock: how the list uses what is at home. */
export const StockRule = z.object({
  /** For every list. */
  subtracts: z.boolean(),
  /** The foods of this list to buy in full anyway. */
  inFull: z.array(z.number().int().positive()).max(500),
});
export type StockRule = z.infer<typeof StockRule>;

const ListStock = StockRule.extend({
  /** What was put away last. Paid, or else estimated. */
  lastShop: z.object({ items: z.number(), cents }).nullable(),
});

export const ShoppingList = z.object({
  isoWeek: z.string(),
  generatedAt: z.string(),
  items: z.array(ShoppingItem),
  estimatedCents: cents,
  actualCents: cents,
  excludedCount: z.number().int().min(0),
  /** The plan asks for something else now. */
  isStale: z.boolean().default(false),
  changedMeals: z.array(ChangedMeal).default([]),
  /** Not for a past week: the stock is the one of now. */
  stock: ListStock.optional(),
});
export type ShoppingList = z.infer<typeof ShoppingList>;

/** GET /shopping-lists/:week/preview: what the list would hold. */
export const GroceryPreview = z.object({
  mode: GenerateInput.shape.mode,
  scope: GroceryScope,
  /** An item with an `id` is on the list already. */
  items: z.array(ShoppingItem.partial({ id: true })),
  /** Planned meals the list is for. */
  meals: z.number(),
  added: z.number(),
  changed: z.number(),
  removed: z.number(),
  /** Without what is at home. */
  estimatedCents: cents,
  /** What the stock saves. */
  savedCents: cents,
});
export type GroceryPreview = z.infer<typeof GroceryPreview>;

/** GET /shopping-lists: how far each week's shopping is. */
export const ListProgress = z.object({
  isoWeek: z.string(),
  toBuy: z.number(),
  bought: z.number(),
});
export type ListProgress = z.infer<typeof ListProgress>;

/** GET /spending: one week of groceries. Money is in cents. */
export const SpendWeek = z.object({
  isoWeek: z.string(),
  estimate: cents,
  paid: cents,
  /** The estimate of what has no price paid. A past week leaves out what wasn't bought. */
  unpaid: cents,
  /** The estimate of what has a price paid, or this price without an estimate. */
  estimateOfPaid: cents,
  kcal: z.number(),
  protein: z.number(),
  /** Paid, or else estimated. */
  byCategory: z.record(Category, cents),
  /** Its shopping isn't over. */
  inProgress: z.boolean(),
});
export type SpendWeek = z.infer<typeof SpendWeek>;
