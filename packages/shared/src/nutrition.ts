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

/** 0–10 (PRD Q8). The rules can't leave that range, so there's no clamp. */
export const healthScore = (n: Nutrition, categories: string[]) =>
  healthRules(n, categories)
    .filter(({ applies }) => applies)
    .reduce((score, { points }) => score + points, 5);

/** What moves the health score, per serving. A recipe starts at 5. */
export const healthRules = (n: Nutrition, categories: string[]) => [
  { label: "Protein 20 g or more", points: 2, applies: n.protein >= 20 },
  { label: "Fibre 5 g or more", points: 1, applies: n.fibre >= 5 },
  {
    label: "300 to 700 kcal",
    points: 1,
    applies: n.kcal >= 300 && n.kcal <= 700,
  },
  {
    label: "3 or more food categories",
    points: 1,
    applies: new Set(categories).size >= 3,
  },
  { label: "Sugars over 15 g", points: -1, applies: n.sugars > 15 },
  { label: "Sodium over 800 mg", points: -1, applies: n.sodiumMg > 800 },
  {
    label: "Fat over 40% of kcal",
    points: -1,
    applies: n.kcal > 0 && (n.fat * 9) / n.kcal > 0.4,
  },
];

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

/** What `grams` of an ingredient become when another one takes its place. Both need kcal for "energy". */
export const replacedGrams = (
  grams: number,
  from: Pick<Per100, "kcal100g">,
  to: Pick<Per100, "kcal100g">,
  match: "weight" | "energy",
) =>
  match === "weight"
    ? grams
    : Math.max(
        0.1,
        Math.round(((grams * from.kcal100g) / to.kcal100g) * 10) / 10,
      );
