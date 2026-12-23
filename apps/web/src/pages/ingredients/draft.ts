import type {
  Category,
  Ingredient,
  IngredientCandidate,
  IngredientInput,
  Source,
  Unit,
} from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";
import { numberOf, numberText } from "../shared/number-of.ts";
import { type PantryFood, pantryOf } from "./pantry.ts";

/** What the editor's fields hold: numbers stay text until the ingredient is saved. */
export type Draft = {
  name: string;
  secondName: string;
  category: Category;
  unit: Unit;
  gramsPerUnit: string;
  portion: string;
  kcal: string;
  carbs: string;
  protein: string;
  fat: string;
  fibre: string;
  sugars: string;
  sodium: string;
  /** In euros. */
  price: string;
  packQty: string;
  packUnit: Unit;
};

export const blankDraft = (category: Category, name = ""): Draft => ({
  name,
  secondName: "",
  category,
  unit: "g",
  gramsPerUnit: "",
  portion: "",
  kcal: "",
  carbs: "",
  protein: "",
  fat: "",
  fibre: "",
  sugars: "",
  sodium: "",
  price: "",
  packQty: "",
  packUnit: "g",
});

export const draftOf = (
  food: Partial<IngredientInput> & Pick<Ingredient, "name">,
): Draft => ({
  name: food.name,
  secondName: food.secondName ?? "",
  category: food.category ?? "others",
  unit: food.defaultUnit ?? "g",
  gramsPerUnit: numberText(food.gramsPerUnit),
  portion: numberText(food.portionG),
  kcal: numberText(food.kcal100g),
  carbs: numberText(food.carbs100g),
  protein: numberText(food.protein100g),
  fat: numberText(food.fat100g),
  fibre: numberText(food.fibre100g),
  sugars: numberText(food.sugars100g),
  sodium: numberText(food.sodiumMg100g),
  price: numberText(food.priceCents == null ? null : food.priceCents / 100),
  packQty: numberText(food.pricePackQty),
  packUnit: food.pricePackUnit ?? "g",
});

export const draftOfCandidate = (food: IngredientCandidate): Draft => ({
  ...draftOf(food),
  packQty: numberText(food.packQty),
  packUnit: food.packUnit ?? "g",
});

export type NumberKey = Exclude<
  keyof Draft,
  "name" | "secondName" | "category" | "unit" | "packUnit"
>;
type Limits = {
  /** Said when it is empty. */
  required?: string;
  isPositive?: boolean;
  max: number;
  tooMuch: string;
};
const GRAMS = { max: 100, tooMuch: "At most 100 g in 100 g" };
const LIMITS: Record<NumberKey, Limits> = {
  gramsPerUnit: {
    isPositive: true,
    max: 5000,
    tooMuch: "Over 5 kg for one unit? Check the number",
  },
  portion: {
    isPositive: true,
    max: 2000,
    tooMuch: "Over 2 kg for one portion? Check the number",
  },
  kcal: {
    required: "Enter the kcal per 100 g",
    max: 900,
    tooMuch: "Over 900 kcal per 100 g is not possible: pure fat is 900",
  },
  carbs: { required: "Enter the carbs, 0 if none", ...GRAMS },
  protein: { required: "Enter the protein, 0 if none", ...GRAMS },
  fat: { required: "Enter the fat, 0 if none", ...GRAMS },
  fibre: GRAMS,
  sugars: GRAMS,
  sodium: { max: 40000, tooMuch: "At most 40 000 mg: pure salt has 39 300" },
  price: {
    max: 1000,
    tooMuch: "Over 1 000 € a pack? Check the decimal comma",
  },
  packQty: {
    isPositive: true,
    max: 100000,
    tooMuch: "That pack is over 100 kg",
  },
};

/** What is wrong with a number. Undefined when it is fine. */
export function numberProblem(
  key: NumberKey,
  text: string,
  required = LIMITS[key].required,
) {
  const { isPositive, max, tooMuch } = LIMITS[key];
  if (!text.trim()) return required;
  const value = numberOf(text);
  if (!Number.isFinite(value)) return "Type a number, like 12,5";
  if (value < 0) return "Can’t be negative";
  if (isPositive && !value) return "Must be more than 0";
  if (value > max) return tooMuch;
}

const valueOf = (text: string) => {
  const value = numberOf(text);
  return Number.isFinite(value) && value >= 0 ? value : 0;
};
const oneDecimal = (n: number) => numberText(Math.round(n * 10) / 10);

/** The macros can't weigh more than the food, nor the sugars more than the carbs. */
function sumProblem(carbs: number, protein: number, fat: number) {
  const sum = carbs + protein + fat;
  // A little more: the tables round their values.
  if (sum > 100.5)
    return `Carbs, protein and fat add up to ${oneDecimal(sum)} g, more than the 100 g they come from`;
}

/** What to fix, by field. `id` is the ingredient being edited. */
export function problemsOf(draft: Draft, foods: Ingredient[], id?: number) {
  const problems: Partial<Record<keyof Draft, string>> = {};
  const add = (key: keyof Draft, problem: string | undefined) => {
    if (problem) problems[key] ??= problem;
  };
  const name = draft.name.trim();
  const twin = foods.find(
    (food) => food.id !== id && fold(food.name) === fold(name),
  );
  add("name", name ? undefined : "Give it a name");
  if (twin) add("name", `“${twin.name}” already exists. Names are unique`);

  for (const key of Object.keys(LIMITS) as NumberKey[]) {
    if (key === "gramsPerUnit") {
      if (draft.unit === "g") continue;
      const one = draft.unit === "piece" ? "pieces" : "ml";
      const ask = `Counted in ${one}: how many grams is ${draft.unit === "piece" ? "one" : "1 ml"}?`;
      add(key, numberProblem(key, draft[key], ask));
    } else if (key !== "portion" || draft.unit !== "piece")
      add(key, numberProblem(key, draft[key]));
  }
  const [carbs, protein, fat] = [draft.carbs, draft.protein, draft.fat].map(
    valueOf,
  ) as [number, number, number];
  add("carbs", sumProblem(carbs, protein, fat));
  if (!problems.carbs && valueOf(draft.sugars) > carbs)
    add(
      "sugars",
      `Sugars are part of the carbs: at most ${oneDecimal(carbs)} g`,
    );
  if (draft.price.trim() && !draft.packQty.trim())
    add("packQty", "Add the pack size so the price per 100 g works");
  if (
    draft.price.trim() &&
    draft.packUnit === "piece" &&
    draft.unit !== "piece"
  )
    add("packQty", "A pack in pieces needs the ingredient counted in pieces");
  return problems;
}

/** The ingredient to save, once there is no problem left. */
export function inputOf(draft: Draft): IngredientInput {
  const optional = (text: string) => (text.trim() ? numberOf(text) : null);
  const hasPrice = Boolean(draft.price.trim());
  return {
    name: draft.name.trim(),
    secondName: draft.secondName.trim() || null,
    category: draft.category,
    defaultUnit: draft.unit,
    gramsPerUnit: draft.unit === "g" ? null : optional(draft.gramsPerUnit),
    portionG: optional(draft.portion),
    kcal100g: numberOf(draft.kcal),
    carbs100g: numberOf(draft.carbs),
    protein100g: numberOf(draft.protein),
    fat100g: numberOf(draft.fat),
    fibre100g: optional(draft.fibre),
    sugars100g: optional(draft.sugars),
    sodiumMg100g: optional(draft.sodium),
    // The price and its pack go together.
    priceCents: hasPrice ? Math.round(numberOf(draft.price) * 100) : null,
    pricePackQty: hasPrice ? optional(draft.packQty) : null,
    pricePackUnit: hasPrice ? draft.packUnit : null,
  };
}

/** The ingredient as it is typed so far: 0 for what is missing. */
export function previewOf(draft: Draft, source: Source = "manual"): PantryFood {
  const input = inputOf(draft);
  const price = valueOf(draft.price);
  const food: Ingredient = {
    ...input,
    id: 0,
    source,
    updatedAt: "",
    kcal100g: valueOf(draft.kcal),
    carbs100g: valueOf(draft.carbs),
    protein100g: valueOf(draft.protein),
    fat100g: valueOf(draft.fat),
    gramsPerUnit: (draft.unit !== "g" && valueOf(draft.gramsPerUnit)) || null,
    portionG: valueOf(draft.portion) || null,
    priceCents: price ? Math.round(price * 100) : null,
    pricePackQty: valueOf(draft.packQty) || null,
  };
  return pantryOf([food], [])[0]!;
}
