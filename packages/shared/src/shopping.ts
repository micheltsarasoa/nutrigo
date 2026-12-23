import { toGrams } from "./nutrition.ts";
import type { Category, Unit } from "./recipes.ts";

// SPEC-005 §7. Money is integer cents; quantities are never rounded here.
type Weighable = { gramsPerUnit?: number | null };
export type PricedIngredient = Weighable & {
  priceCents?: number | null;
  pricePackQty?: number | null;
  pricePackUnit?: Unit | null;
};
type PlanLine = {
  ingredient: Weighable & { id: number; name: string; category: Category };
  quantity: number;
  unit: Unit;
};
export type BuiltItem = {
  ingredientId: number;
  label: string;
  category: Category;
  quantity: number;
  unit: Unit;
};

export const grams = (q: number, unit: Unit, i: Weighable) =>
  toGrams(q, unit, {
    ...i,
    kcal100g: 0,
    carbs100g: 0,
    protein100g: 0,
    fat100g: 0,
  });
export const canConvert = (unit: Unit, i: Weighable) =>
  unit !== "piece" || Boolean(i.gramsPerUnit);

export function buildList(
  entries: { recipeId: number; servings: number }[],
  recipes: { id: number; servings: number; lines: PlanLine[] }[],
  ingredients: PlanLine[] = [],
): BuiltItem[] {
  const byIngredient = new Map<
    number,
    { line: PlanLine; perUnit: Map<Unit, number> }
  >();
  const add = (line: PlanLine, quantity: number) => {
    const group = byIngredient.get(line.ingredient.id) ?? {
      line,
      perUnit: new Map(),
    };
    group.perUnit.set(
      line.unit,
      (group.perUnit.get(line.unit) ?? 0) + quantity,
    );
    byIngredient.set(line.ingredient.id, group);
  };
  for (const { recipeId, servings } of entries) {
    const recipe = recipes.find((r) => r.id === recipeId);
    if (!recipe) continue;
    for (const line of recipe.lines)
      add(line, (line.quantity * servings) / recipe.servings);
  }
  for (const line of ingredients) add(line, line.quantity);
  return [...byIngredient.values()].flatMap(
    ({ line: { ingredient: i }, perUnit }) => {
      const base = { ingredientId: i.id, label: i.name, category: i.category };
      const units = [...perUnit];
      if (units.length > 1 && units.every(([u]) => canConvert(u, i))) {
        const quantity = units.reduce((sum, [u, q]) => sum + grams(q, u, i), 0);
        return [{ ...base, quantity, unit: "g" as const }];
      }
      return units.map(([unit, quantity]) => ({ ...base, quantity, unit }));
    },
  );
}

/**
 * Whole packs to buy (AC-3), and the share of them left over (0 to 1).
 * Null when there is no price or the units cannot be converted (AC-4).
 */
export function packsFor(
  quantity: number,
  unit: Unit,
  { priceCents, pricePackQty, pricePackUnit, ...weight }: PricedIngredient,
) {
  if (priceCents == null || !pricePackQty || !pricePackUnit) return null;
  if (!canConvert(unit, weight) || !canConvert(pricePackUnit, weight))
    return null;
  const inPackUnit =
    unit === pricePackUnit
      ? quantity
      : grams(quantity, unit, weight) / grams(1, pricePackUnit, weight);
  // The epsilon absorbs float noise from summed fractions, so 500.0000000001 g is one pack.
  const count = Math.ceil(inPackUnit / pricePackQty - 1e-9);
  return {
    count,
    unused: Math.max(0, 1 - inPackUnit / (count * pricePackQty)),
  };
}

export function estimateCost(
  quantity: number,
  unit: Unit,
  ingredient: PricedIngredient,
) {
  const packs = packsFor(quantity, unit, ingredient);
  return packs && packs.count * ingredient.priceCents!;
}
