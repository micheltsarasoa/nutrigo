import type {
  Coverage,
  FridgeFood,
  FridgeMeal,
  FoodNeed,
  Ingredient,
  Place,
  StockItem,
} from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";

/** Food is "to use soon" from a week before its date. */
export const SOON = 7;

export const PLACES: { key: Place; name: string }[] = [
  { key: "fridge", name: "Fridge" },
  { key: "freezer", name: "Freezer" },
  { key: "pantry", name: "Pantry" },
];
export const placeName = (place: Place) =>
  PLACES.find(({ key }) => key === place)!.name;

/** Where a food usually goes. The owner can change it. */
export const usualPlace = ({ category }: Ingredient): Place =>
  category === "grains" || category === "others" ? "pantry" : "fridge";

/** What the plan says of a food at home. */
export const STATUSES = ["Covered", "Partial", "Missing"] as const;
export type Status = (typeof STATUSES)[number] | "Unused";

export type Row = {
  food: FridgeFood;
  /** Where there is some. */
  stock: StockItem[];
  inStock: number;
  /** Null when no planned meal uses it. */
  need: FoodNeed | null;
  status: Status;
  /** The planned meals that still need it, and how much of it. */
  uses: { meal: FridgeMeal; grams: number }[];
};

function statusOf(need: FoodNeed | undefined): Status {
  if (!need?.needed) return "Unused";
  if (!need.toBuy) return "Covered";
  return need.inStock ? "Partial" : "Missing";
}

/** One row per food, whether there is some or not. */
export const rowsOf = (
  foods: FridgeFood[],
  stock: StockItem[],
  { meals, needs }: Coverage,
): Row[] =>
  foods.map((food) => {
    const isFood = (line: { ingredientId: number }) =>
      line.ingredientId === food.id;
    const need = needs.find(isFood);
    const here = stock.filter(isFood);
    return {
      food,
      stock: here,
      inStock: here.reduce((sum, { grams }) => sum + grams, 0),
      need: need ?? null,
      status: statusOf(need),
      uses: meals
        .filter((meal) => !meal.isEaten)
        .flatMap((meal) =>
          meal.foods.filter(isFood).map(({ grams }) => ({ meal, grams })),
        ),
    };
  });

/** The soonest date, in one place or in all of them. */
export const soonest = ({ stock }: Row, place?: Place) =>
  stock
    .filter((item) => !place || item.place === place)
    .flatMap(({ useBy }) => useBy ?? [])
    .sort()[0] ?? null;

export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

export type View = "stock" | "buy";
export type Filter = "All" | Place | Status;
export type Sort = "Use first" | "Name" | "Amount" | "Cost";
export const SORTS: Record<View, Sort[]> = {
  stock: ["Use first", "Name"],
  buy: ["Name", "Amount", "Cost"],
};

/** The rows of a view, before its tabs. */
export const inView = (rows: Row[], view: View, query: string) =>
  rows.filter(
    ({ food, inStock, need }) =>
      (view === "buy" ? need?.toBuy : inStock) &&
      fold(`${food.name} ${food.secondName ?? ""}`).includes(
        fold(query.trim()),
      ),
  );

export const passes = (row: Row, filter: Filter) =>
  filter === "All" ||
  row.status === filter ||
  row.stock.some(({ place }) => place === filter);

export function sortRows(rows: Row[], sort: Sort, place?: Place) {
  const by: Record<Sort, (a: Row, b: Row) => number> = {
    Name: () => 0,
    // Without a date, it comes last.
    "Use first": (a, b) =>
      (soonest(a, place) ?? "9").localeCompare(soonest(b, place) ?? "9"),
    Amount: (a, b) => (b.need?.toBuy ?? 0) - (a.need?.toBuy ?? 0),
    Cost: (a, b) => (b.need?.cents ?? 0) - (a.need?.cents ?? 0),
  };
  return rows.toSorted(
    (a, b) => by[sort](a, b) || a.food.name.localeCompare(b.food.name, "fr"),
  );
}

export type CheckedMeal = Coverage["meals"][number];

/** Foods planned on their own in the same meal are shown together. */
export function groupMeals(meals: CheckedMeal[]) {
  const groups: CheckedMeal[] = [];
  for (const meal of meals) {
    const at = groups.findIndex(
      (group) =>
        !meal.recipe &&
        !group.recipe &&
        group.date === meal.date &&
        group.slot === meal.slot &&
        group.isEaten === meal.isEaten,
    );
    const group = groups[at];
    if (!group) groups.push(meal);
    else
      groups[at] = {
        ...group,
        foods: [...group.foods, ...meal.foods],
        missing: group.missing + meal.missing,
      };
  }
  return groups;
}

type Weighed = Pick<Ingredient, "defaultUnit" | "gramsPerUnit">;

/** The unit its amounts are shown in. Pieces need the weight of one. */
export const unitOf = ({ defaultUnit, gramsPerUnit }: Weighed) =>
  defaultUnit === "piece" && !gramsPerUnit ? "g" : defaultUnit;

/** The grams in one unit of the food: 60 for an egg, 1 when it is weighed. */
export const unitGrams = (food: Weighed, unit = unitOf(food)) =>
  unit === "g" ? 1 : (food.gramsPerUnit ?? 1);

/** The grams in a pack. Null when they are unknown. */
export const packGrams = (food: Ingredient) =>
  food.pricePackQty &&
  food.pricePackUnit &&
  (food.pricePackUnit !== "piece" || food.gramsPerUnit)
    ? food.pricePackQty * unitGrams(food, food.pricePackUnit)
    : null;
