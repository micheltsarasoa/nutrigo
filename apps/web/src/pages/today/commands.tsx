import type { MealType } from "@nutrigo/shared";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import type { Command } from "../../shell/palette-commands.ts";
import { PaletteIcon } from "../../shell/PaletteIcon.tsx";
import ui from "../../shell/ui.module.css";
import { MEAL_NAMES } from "../shared/day.ts";
import {
  amountText,
  type Food,
  isRecipe,
  isValid,
  kcalPer,
  parseQuick,
  searchFoods,
} from "./foods.ts";
import { Marked } from "../shared/Marked.tsx";
import { SourceTag } from "./SourceTag.tsx";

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
  actions: {
    label: string;
    detail?: string;
    icon: IconName;
    shortcut?: string;
    run: () => void;
  }[];
};

/** What Today adds to the command palette. */
export function todayCommands(query: string, context: Context): Command[] {
  const { foods, recent, number, onAdd, onOpen, actions } = context;
  const { term, amount, slot } = parseQuick(query);
  const meal = slot ?? context.slot;
  const found = term ? searchFoods(foods, term) : [];
  const word = term.split(" ")[0]!;

  const option = (food: Food, group: string): Command => ({
    id: food.key,
    group,
    mark: <FoodThumb category={food.category} size="sm" />,
    label: <Marked text={food.name} word={word} />,
    detail: `${kcalPer(food, number)} · usually ${amountText(food, food.usual, number)}`,
    end: <SourceTag food={food} />,
    run: () =>
      onOpen(food, amount && isValid(food, amount) ? amount : food.usual, meal),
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
    ...actions
      .filter(({ label }) => fold(label).includes(term))
      .map(({ label, detail, icon, shortcut, run }) => ({
        id: label,
        group: "Actions",
        mark: <PaletteIcon name={icon} />,
        label,
        detail,
        end: shortcut && <kbd className={ui.kbd}>{shortcut}</kbd>,
        run,
      })),
  ];
}
