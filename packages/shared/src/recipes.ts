import { z } from "zod";
import type { Nutrition } from "./nutrition.ts";

// SPEC-002 §5 and data-model.md. JSON is camelCase; the DB stays snake_case.
export const MealType = z.enum(["breakfast", "lunch", "snack", "dinner"]);
export type MealType = z.infer<typeof MealType>;
export const Category = z.enum([
  "grains",
  "veggies",
  "protein",
  "fruits",
  "dairy",
  "others",
]);
export type Category = z.infer<typeof Category>;
export const Unit = z.enum(["g", "ml", "piece"]);
export type Unit = z.infer<typeof Unit>;
export const Difficulty = z.enum(["easy", "medium", "hard"]);
export type Difficulty = z.infer<typeof Difficulty>;
export const Source = z.enum(["manual", "off", "ciqual", "ai_estimate"]);
export type Source = z.infer<typeof Source>;

/** The dish drawings, and the foods that colour them (DishDrawing.tsx). */
export const DISHES = [
  "bowl",
  "soup",
  "salad",
  "buddha",
  "plate",
  "pie",
  "galette",
  "pasta",
  "stew",
  "gratin",
  "toast",
  "omelette",
  "pan",
  "snack",
  "balls",
  "jar",
  "stack",
] as const;
export type Dish = (typeof DISHES)[number];
const FOOD_COLOURS =
  "tomato|leaf|herb|avocado|cream|grain|bread|crust|meat|salmon|yolk|pumpkin|berry|lentil|white|choc|fish|chick";
/** A dish and its three colours: "bowl white berry grain". */
export const Drawing = z
  .string()
  .regex(new RegExp(`^(${DISHES.join("|")})( (${FOOD_COLOURS})){3}$`));

const name = z.string().trim().min(1).max(100);
const amount = z.number().min(0);
const minutes = z.number().int().min(0);

const IngredientBase = z.object({
  name,
  /** Its other names, for the search. */
  secondName: z.string().trim().max(200).nullish(),
  category: Category,
  kcal100g: amount,
  carbs100g: amount,
  protein100g: amount,
  fat100g: amount,
  fibre100g: amount.nullish(),
  sugars100g: amount.nullish(),
  sodiumMg100g: amount.nullish(),
  defaultUnit: Unit,
  gramsPerUnit: z.number().positive().nullish(),
  /** The usual portion, in grams. */
  portionG: z.number().positive().nullish(),
  // The price per pack (SPEC-005 §6): all three or none.
  priceCents: z.number().int().min(0).nullish(),
  pricePackQty: z.number().positive().nullish(),
  pricePackUnit: Unit.nullish(),
});

const PRICE = ["priceCents", "pricePackQty", "pricePackUnit"] as const;
const wholePrice = (v: Partial<Record<(typeof PRICE)[number], unknown>>) => {
  const set = PRICE.filter((k) => v[k] != null).length;
  return set === 0 || set === 3;
};
const priceRule = {
  message: "A price needs its pack size and unit",
  path: ["priceCents"],
};

export const IngredientInput = IngredientBase.refine(wholePrice, priceRule);
export type IngredientInput = z.infer<typeof IngredientInput>;
export const NutritionSource = z.enum(["ciqual", "off"]);
export type NutritionSource = z.infer<typeof NutritionSource>;
export const IngredientCandidate = IngredientBase.partial().extend({
  name,
  source: NutritionSource,
  externalId: z.string().regex(/^\d{1,20}$/),
  brand: z.string().optional(),
  /** What a pack holds. The sources give no price. */
  packQty: z.number().positive().optional(),
  packUnit: z.enum(["g", "ml"]).optional(),
});
export type IngredientCandidate = z.infer<typeof IngredientCandidate>;
export const IngredientImportInput = z.object({
  source: NutritionSource,
  externalId: IngredientCandidate.shape.externalId,
  ingredient: IngredientInput,
});
// A patch with any price field carries all three (or nulls them all).
export const IngredientPatch = IngredientBase.partial().refine(
  (v) =>
    PRICE.every((k) => v[k] === undefined) ||
    (PRICE.every((k) => v[k] !== undefined) && wholePrice(v)),
  priceRule,
);
export type IngredientPatch = z.infer<typeof IngredientPatch>;
export const Ingredient = IngredientBase.extend({
  recipeUses: z.number().int().nonnegative().optional(),
  id: z.number().int(),
  source: Source,
  /** Its code in the source: a CIQUAL code or a barcode. */
  externalId: z.string().nullish(),
  updatedAt: z.string(),
});
export type Ingredient = z.infer<typeof Ingredient>;

/** GET /api/ingredients/:id/usage: a recipe that uses it, and how much of it. */
export const IngredientUsage = z.object({
  id: z.number().int(),
  name: z.string(),
  grams: z.number(),
  servings: z.number(),
});
export type IngredientUsage = z.infer<typeof IngredientUsage>;

/** A line of a recipe before a replacement. */
const ReplacedLine = z.object({
  recipeId: z.number().int().positive(),
  ingredientId: z.number().int().positive(),
  quantity: z.number().positive(),
  unit: Unit,
  position: z.number().int().min(0),
});
/** POST /api/ingredients/:id/replace: `before` is what its undo needs. */
export const IngredientReplaced = z.object({
  replacedCount: z.number(),
  before: z.array(ReplacedLine),
});
export type IngredientReplaced = z.infer<typeof IngredientReplaced>;

const RecipeIngredientInput = z.object({
  ingredientId: z.number().int().positive(),
  quantity: z.number().positive(),
  unit: Unit,
});
const Step = z.object({ title: name, body: z.string().trim().max(2000) });
const Tool = z.object({ name });

/** The first one gives the recipe its colour. */
const MealTypes = z
  .array(MealType)
  .min(1)
  .refine((types) => new Set(types).size === types.length, "Listed twice");

export const RecipeInput = z.object({
  name,
  description: z.string().trim().max(2000).nullish(),
  mealTypes: MealTypes,
  isVeggie: z.boolean().optional(),
  drawing: Drawing.nullish(),
  servings: z.number().int().positive(),
  difficulty: Difficulty.nullish(),
  prepMin: minutes.nullish(),
  cookMin: minutes.nullish(),
  rating: z.number().int().min(1).max(5).nullish(),
  notes: z.string().trim().max(5000).nullish(),
  // recipe_ingredient's primary key is (recipe_id, ingredient_id).
  ingredients: z.array(RecipeIngredientInput).superRefine((lines, ctx) => {
    lines.forEach((line, i) => {
      if (lines.findIndex((l) => l.ingredientId === line.ingredientId) < i)
        ctx.addIssue({
          code: "custom",
          path: [i, "ingredientId"],
          message: "Ingredient listed twice",
        });
    });
  }),
  steps: z.array(Step),
  tools: z.array(Tool),
});
export type RecipeInput = z.infer<typeof RecipeInput>;

/** The day of the last meal eaten, or marked cooked by hand if it is later. */
const LastCooked = z.string().nullish();

export const Recipe = RecipeInput.extend({
  id: z.number().int(),
  photoPath: z.string().nullable(),
  favourite: z.boolean().optional(),
  lastCooked: LastCooked,
  archivedAt: z.string().nullish(),
  updatedAt: z.string(),
  ingredients: z.array(
    RecipeIngredientInput.extend({ name, secondName: z.string().nullish() }),
  ),
});
export type Recipe = z.infer<typeof Recipe>;

/** Its meals in every week. */
const MealsOfRecipe = z.object({
  plannedMeals: z
    .array(z.object({ date: z.string(), slot: MealType }))
    .default([]),
  eatenCount: z.number().default(0),
});

export const RecipeSummary = MealsOfRecipe.extend({
  id: z.number().int(),
  name,
  description: z.string().nullish(),
  /** Its ingredients, for the search. */
  foods: z
    .array(z.object({ name: z.string(), secondName: z.string().nullish() }))
    .optional(),
  mealTypes: MealTypes,
  isVeggie: z.boolean().optional(),
  lastCooked: LastCooked,
  rating: z.number().int().nullable(),
  photoPath: z.string().nullable(),
  drawing: Drawing.nullish(),
  kcalPerServing: z.number(),
  carbsPerServing: z.number().optional(),
  proteinPerServing: z.number().optional(),
  fatPerServing: z.number().optional(),
  favourite: z.boolean().optional(),
  healthScore: z.number(),
  totalMin: z.number().nullable(),
});
export type RecipeSummary = z.infer<typeof RecipeSummary>;

// GET /api/recipes. Each sort puts the best first and missing values last.
export const RecipeSort = z.enum(["name", "kcal", "health", "time", "rating"]);
export type RecipeSort = z.infer<typeof RecipeSort>;
export const RecipeQuery = z.object({
  q: z.string().optional(),
  mealType: MealType.optional(),
  sort: RecipeSort.default("name"),
});

// GET /api/recipes/:id: the recipe plus its computed values (SPEC-002 §7).
export const RecipeDetail = Recipe.extend({
  ...MealsOfRecipe.shape,
  nutritionPerServing: z.object({
    kcal: z.number(),
    carbs: z.number(),
    protein: z.number(),
    fat: z.number(),
    fibre: z.number(),
    sugars: z.number(),
    sodiumMg: z.number(),
  }) satisfies z.ZodType<Nutrition>,
  healthScore: z.number(),
  totalMin: z.number().nullable(),
});
export type RecipeDetail = z.infer<typeof RecipeDetail>;
