import { z } from "zod";
import { Category, Unit } from "./recipes.ts";

// SPEC-005 §5. JSON is camelCase; money is integer cents.
const cents = z.number().int().min(0);

export const GroceryScope = z.enum(["week", "remaining"]);
export type GroceryScope = z.infer<typeof GroceryScope>;
export const GenerateInput = z.object({
  mode: z.enum(["create", "regenerate"]),
  scope: GroceryScope.optional(),
});
export type GenerateInput = z.infer<typeof GenerateInput>;

export const ShoppingItemInput = z.object({
  label: z.string().trim().min(1).max(100),
  category: Category,
  quantity: z.number().positive().nullish(),
  unit: Unit.nullish(),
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
  unit: Unit.nullable(),
  estCostCents: cents.nullable(),
  actualCostCents: cents.nullable(),
  purchasedAt: z.string().nullable(),
  updatedAt: z.string(),
  clientId: z.uuid().optional(),
  noLongerInPlan: z.boolean().optional(),
  atHome: z.boolean().optional(),
});
export type ShoppingItem = z.infer<typeof ShoppingItem>;

export const ItemPatch = z.object({
  purchased: z.boolean().optional(),
  actualCostCents: cents.nullable().optional(),
  quantity: z.number().positive().optional(),
  atHome: z.boolean().optional(),
});
export const ItemPatchBatch = z.array(
  z.object({
    id: z.number().int(),
    patch: ItemPatch,
    updatedAt: z.string().refine((d) => !Number.isNaN(Date.parse(d))),
  }),
);
export type ItemPatchBatch = z.infer<typeof ItemPatchBatch>;

export const ShoppingList = z.object({
  isoWeek: z.string(),
  generatedAt: z.string(),
  items: z.array(ShoppingItem),
  estimatedCents: cents,
  actualCents: cents,
  excludedCount: z.number().int().min(0),
});
export type ShoppingList = z.infer<typeof ShoppingList>;

/** GET /shopping-lists/:week/preview: what the list would hold. */
export const GroceryPreview = z.object({
  mode: GenerateInput.shape.mode,
  scope: GroceryScope,
  items: z.array(
    ShoppingItem.pick({
      label: true,
      category: true,
      quantity: true,
      unit: true,
      estCostCents: true,
      atHome: true,
    }),
  ),
  /** Planned meals the list is for. */
  meals: z.number(),
  added: z.number(),
  changed: z.number(),
  removed: z.number(),
  /** Without what is at home. */
  estimatedCents: cents,
});
export type GroceryPreview = z.infer<typeof GroceryPreview>;
