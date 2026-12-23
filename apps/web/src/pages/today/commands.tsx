import type { MealType } from "@nutrigo/shared";
import type { Command } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import { MEAL_NAMES } from "../shared/day.ts";
import {
  type Action,
  actionCommands,
  foodCommand,
} from "../shared/food-commands.tsx";
import {
  amountText,
  type Food,
  isRecipe,
  isValid,
  parseQuick,
  searchFoods,
} from "../shared/foods.ts";
import { Marked } from "../shared/Marked.tsx";

type Context = {
  foods: Food[];
  recent: Food[];
  /** The meal used when the text names none. */
  slot: MealType;
  number: (n: number) => string;
  /** Adds at once: "skyr 150 breakfast". */
  onAdd: (food: Food, amount: number, slot: MealType) => void;
  /** Opens the dialog on this food. */
  onOpen: (food: Food, amount: number, slot: MealType) => void;
  actions: Action[];
};

/** What Today adds to the command palette. */
export function todayCommands(query: string, context: Context): Command[] {
  const { foods, recent, number, onAdd, onOpen, actions } = context;
  const { term, amount, slot } = parseQuick(query);
  const meal = slot ?? context.slot;
  const found = term ? searchFoods(foods, term) : [];
  const word = term.split(" ")[0]!;

  const option = (food: Food, group: string) =>
    foodCommand({
      food,
      group,
      word,
      number,
      run: () =>
        onOpen(
          food,
          amount && isValid(food, amount) ? amount : food.usual,
          meal,
        ),
    });
  const first = found.find((food) => amount && isValid(food, amount));
  const quick: Command[] =
    first && amount
      ? [
          {
            ...option(first, "Add in one go"),
            id: "quick",
            quick: true,
            label: (
              <>
                Add{" "}
                <b>
                  <Marked text={first.name} word={word} />
                </b>{" "}
                {amountText(first, amount, number)} to {MEAL_NAMES[meal]}
              </>
            ),
            detail: `${number(Math.round(first.nutrition.kcal * amount))} kcal`,
            end: <kbd className={ui.kbd}>Enter</kbd>,
            run: () => onAdd(first, amount, meal),
          },
        ]
      : [];
  const ingredients = found.filter((food) => !isRecipe(food)).slice(0, 6);
  const recipes = found.filter(isRecipe).slice(0, 4);
  return [
    ...quick,
    ...(term ? [] : recent.slice(0, 4)).map((f) => option(f, "Recent")),
    ...ingredients.map((food) => option(food, "Ingredients")),
    ...recipes.map((food) => option(food, "Recipes")),
    ...actionCommands(actions, term),
  ];
}
