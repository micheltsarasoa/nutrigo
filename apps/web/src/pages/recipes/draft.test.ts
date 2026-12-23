import type { Ingredient } from "@nutrigo/shared";
import { expect, it } from "vitest";
import {
  blankDraft,
  type Draft,
  draftOf,
  inputOf,
  moved,
  nutritionOf,
  problemsOf,
  toggled,
  usualQuantity,
} from "./draft.ts";

const food = (over: Partial<Ingredient>) =>
  ({
    id: 1,
    name: "Oats",
    category: "grains",
    kcal100g: 400,
    carbs100g: 60,
    protein100g: 10,
    fat100g: 5,
    defaultUnit: "g",
    ...over,
  }) as Ingredient;
const FOODS = [
  food({}),
  food({ id: 2, name: "Œuf", defaultUnit: "piece", gramsPerUnit: 50 }),
];
const line = (over: Partial<Draft["lines"][number]> = {}) => ({
  key: 1,
  ingredientId: 1,
  text: "Oats",
  quantity: "80",
  unit: "g" as const,
  ...over,
});
const draft = (over: Partial<Draft> = {}): Draft => ({
  ...blankDraft("breakfast"),
  name: "Porridge",
  lines: [line()],
  steps: [],
  ...over,
});

it("a blank recipe misses a name and an ingredient", () => {
  expect(problemsOf(blankDraft("lunch", "Dahl"))).toEqual({
    lines: "Add at least one ingredient: nutrition comes from them.",
  });
  expect(Object.keys(problemsOf(blankDraft("lunch")))).toEqual([
    "name",
    "lines",
  ]);
  expect(problemsOf(draft())).toEqual({});
});

it.each<[string, Partial<Draft>, Record<string, string>]>([
  [
    "no meal type",
    { mealTypes: [] },
    { mealTypes: "Pick at least one meal type." },
  ],
  [
    "half a serving",
    { servings: "1,5" },
    { servings: "A whole number from 1 to 50." },
  ],
  [
    "a time that is not a number",
    { prepMin: "abc", cookMin: "" },
    { prepMin: "Minutes, from 0 to 1 440." },
  ],
  [
    "an unknown ingredient, without a quantity",
    { lines: [line({ ingredientId: null, text: "Oat", quantity: "" })] },
    {
      "food-1": "“Oat” is not in your ingredients. Pick one from the list.",
      "quantity-1": "The quantity must be more than 0.",
    },
  ],
  [
    "the same ingredient twice",
    { lines: [line(), line({ key: 2 })] },
    { "food-2": "Oats is already in this recipe." },
  ],
  [
    "a step without a title",
    { steps: [{ key: 5, title: " ", body: "Stir" }] },
    { "step-5": "Give this step a short title." },
  ],
])("refuses %s", (_, over, problems) => {
  expect(problemsOf(draft(over))).toEqual(problems);
});

it("gives the recipe to save, without its empty lines and steps", () => {
  const input = inputOf(
    draft({
      description: " ",
      prepMin: "",
      cookMin: "10",
      lines: [
        line({ quantity: "82,5" }),
        line({ key: 2, ingredientId: null, text: "", quantity: "" }),
      ],
      steps: [
        { key: 1, title: " Cook ", body: "" },
        { key: 2, title: "", body: "" },
      ],
      tools: ["Pot"],
    }),
    4,
  );
  expect(input).toMatchObject({
    name: "Porridge",
    description: null,
    mealTypes: ["breakfast"],
    prepMin: null,
    cookMin: 10,
    rating: 4,
    ingredients: [{ ingredientId: 1, quantity: 82.5, unit: "g" }],
    steps: [{ title: "Cook", body: "" }],
    tools: [{ name: "Pot" }],
  });
});

it("opens a recipe and saves it unchanged", () => {
  const recipe = inputOf(draft({ isVeggie: true, notes: "Hot" }), null);
  const opened = draftOf({
    ...recipe,
    ingredients: recipe.ingredients.map((l) => ({ ...l, name: "Oats" })),
  });
  expect(inputOf(opened, null)).toEqual(recipe);
});

it("computes a serving from the lines that are ready", () => {
  const { perServing, parts } = nutritionOf(
    draft({
      servings: "2",
      lines: [
        line(),
        line({ key: 2, ingredientId: 2, quantity: "2", unit: "piece" }),
        line({ key: 3, ingredientId: null }),
      ],
    }),
    FOODS,
  );
  expect(perServing.kcal).toBe((320 + 400) / 2);
  expect(parts.map((part) => [part.key, part.kcal])).toEqual([
    [2, 400],
    [1, 320],
  ]);
});

it("fills in 100 g or one piece a serving", () => {
  expect(usualQuantity(FOODS[0]!, "2")).toBe("200");
  expect(usualQuantity(FOODS[1]!, "2")).toBe("2");
  expect(usualQuantity(food({ portionG: 50 }), "2")).toBe("100");
  const milk = food({ portionG: 200, defaultUnit: "ml", gramsPerUnit: 1.03 });
  expect(usualQuantity(milk, "2")).toBe("388");
});

it("keeps the first meal type first, and moves a line", () => {
  expect(toggled(["dinner"], "lunch")).toEqual(["dinner", "lunch"]);
  expect(toggled(["dinner", "lunch"], "dinner")).toEqual(["lunch"]);
  expect(moved(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
});
