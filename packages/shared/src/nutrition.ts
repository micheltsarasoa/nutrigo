// SPEC-002 §7. Values are never rounded here; rounding is for display only.

type Unit = "g" | "ml" | "piece";
type Per100 = {
  kcal100g: number;
  carbs100g: number;
  protein100g: number;
  fat100g: number;
  fibre100g?: number | null;
  sugars100g?: number | null;
  sodiumMg100g?: number | null;
  gramsPerUnit?: number | null;
};
type Line = { quantity: number; unit: Unit };

export type Nutrition = {
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
  fibre: number;
  sugars: number;
  sodiumMg: number;
};

export function toGrams(quantity: number, unit: Unit, ingredient: Per100) {
  if (unit === "g") return quantity;
  if (unit === "ml") return quantity * (ingredient.gramsPerUnit ?? 1);
  if (!ingredient.gramsPerUnit)
    throw new Error("A piece needs the ingredient's grams per unit");
  return quantity * ingredient.gramsPerUnit;
}

export function nutritionPerServing(recipe: {
  servings: number;
  ingredients: (Line & { ingredient: Per100 })[];
}): Nutrition {
  const n: Nutrition = {
    kcal: 0,
    carbs: 0,
    protein: 0,
    fat: 0,
    fibre: 0,
    sugars: 0,
    sodiumMg: 0,
  };
  for (const { quantity, unit, ingredient: i } of recipe.ingredients) {
    const f = toGrams(quantity, unit, i) / 100 / recipe.servings;
    n.kcal += i.kcal100g * f;
    n.carbs += i.carbs100g * f;
    n.protein += i.protein100g * f;
    n.fat += i.fat100g * f;
    n.fibre += (i.fibre100g ?? 0) * f;
    n.sugars += (i.sugars100g ?? 0) * f;
    n.sodiumMg += (i.sodiumMg100g ?? 0) * f;
  }
  return n;
}

export function nutritionPerGram(ingredient: Per100) {
  return nutritionPerServing({
    servings: 1,
    ingredients: [{ ingredient, quantity: 1, unit: "g" }],
  });
}

export function scaleQuantities<L extends Line>(
  recipe: { servings: number; ingredients: L[] },
  servings: number,
): L[] {
  return recipe.ingredients.map((line) => ({
    ...line,
    quantity:
      Math.round((line.quantity * servings * 100) / recipe.servings) / 100,
  }));
}

export function totalTime(recipe: {
  prepMin?: number | null;
  cookMin?: number | null;
}) {
  if (recipe.prepMin == null && recipe.cookMin == null) return null;
  return (recipe.prepMin ?? 0) + (recipe.cookMin ?? 0);
}

/** 0–10 (PRD Q8). The bonuses and penalties can't leave that range, so there's no clamp. */
export function healthScore(n: Nutrition, categories: string[]) {
  return healthFactors(n, categories).reduce(
    (score, item) => score + item.points,
    5,
  );
}

export function healthFactors(n: Nutrition, categories: string[]) {
  return [
    { label: "At least 20 g of protein", points: 2, applies: n.protein >= 20 },
    { label: "At least 5 g of fibre", points: 1, applies: n.fibre >= 5 },
    {
      label: "Between 300 and 700 kcal",
      points: 1,
      applies: n.kcal >= 300 && n.kcal <= 700,
    },
    {
      label: "At least three ingredient categories",
      points: 1,
      applies: new Set(categories).size >= 3,
    },
    { label: "More than 15 g of sugars", points: -1, applies: n.sugars > 15 },
    {
      label: "More than 800 mg of sodium",
      points: -1,
      applies: n.sodiumMg > 800,
    },
    {
      label: "More than 40% of energy from fat",
      points: -1,
      applies: n.kcal > 0 && (n.fat * 9) / n.kcal > 0.4,
    },
  ]
    .filter(({ applies }) => applies)
    .map(({ label, points }) => ({ label, points }));
}

/** The vertices are carbs (left), protein (top), and fat (right). */
export function macroTrianglePoint({
  carbs,
  protein,
  fat,
}: Pick<Nutrition, "carbs" | "protein" | "fat">) {
  const total = 4 * (carbs + protein) + 9 * fat;
  if (total <= 0) return null;
  return { x: (2 * protein + 9 * fat) / total, y: (4 * protein) / total };
}

export const RECIPE_SWEET_SPOT = {
  minKcal: 300,
  maxKcal: 700,
  minProtein: 20,
} as const;
export function inRecipeSweetSpot(kcal: number, protein: number) {
  const { minKcal, maxKcal, minProtein } = RECIPE_SWEET_SPOT;
  return kcal >= minKcal && kcal <= maxKcal && protein >= minProtein;
}
