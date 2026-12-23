import type { Command } from "../../shell/palette-commands.ts";
import {
  type Action,
  actionCommands,
  foodCommand,
} from "../shared/food-commands.tsx";
import { fold } from "../../shell/fold.ts";
import { type Food, isRecipe, searchFoods } from "../shared/foods.ts";
import { DishThumb } from "../shared/DishThumb.tsx";

type Context = {
  foods: Food[];
  number: (n: number) => string;
  /** Opens the add dialog on this food. */
  onOpen: (food: Food) => void;
  actions: Action[];
};

/** What Meal plan adds to the command palette: its actions first, then what the text finds. */
export function planCommands(
  query: string,
  { foods, number, onOpen, actions }: Context,
): Command[] {
  const term = fold(query);
  const found = term ? searchFoods(foods, term) : [];
  const option = (food: Food, group: string) =>
    foodCommand({
      food,
      group,
      word: term.split(" ")[0]!,
      number,
      thumb: <DishThumb food={food} size="sm" />,
      run: () => onOpen(food),
    });
  const recipes = found
    .filter(isRecipe)
    .slice(0, 6)
    .map((food) => option(food, "Recipes"));
  const ingredients = found
    .filter((food) => !isRecipe(food))
    .slice(0, 4)
    .map((food) => option(food, "Ingredients"));
  const doable = actionCommands(actions, term);
  return recipes.length
    ? [...recipes, ...ingredients, ...doable]
    : [...doable, ...ingredients];
}
