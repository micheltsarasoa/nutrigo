import { type Ingredient, MealType } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import type { Command } from "../../shell/palette-commands.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { DishTile } from "../shared/DishThumb.tsx";
import { type Action, actionCommands } from "../shared/food-commands.tsx";
import { Marked } from "../shared/Marked.tsx";
import { foodsOf } from "../shared/foods.ts";
import { plural } from "../shared/plural.ts";
import { SourceTag } from "../shared/SourceTag.tsx";
import styles from "./Dialogs.module.css";
import {
  duration,
  filterRecipes,
  type Filters,
  type LibraryRecipe,
  matchedFood,
  NO_FILTER,
  type Sort,
  SORTS,
  sortRecipes,
  TAGS,
  TAG_ICONS,
  type TagKey,
} from "./library.ts";

type Context = {
  recipes: LibraryRecipe[];
  foods: Ingredient[];
  number: (n: number) => string;
  isList: boolean;
  isSelecting: boolean;
  onOpen: (id: number) => void;
  onSearch: () => void;
  onView: () => void;
  onSelect: () => void;
  /** Show the library after that. */
  onFilters: (change: Partial<Filters>) => void;
  onSort: (sort: Sort) => void;
  onNew: () => void;
};

/** What Recipes adds to the command palette: recipes, ingredients that find some, then the actions. */
export function recipeCommands(query: string, on: Context): Command[] {
  const term = fold(query.trim());
  const word = term.split(" ")[0]!;
  const actions = actionCommands(actionsOf(on), term).slice(0, term ? 8 : 6);

  const starts = ({ name }: LibraryRecipe) => fold(name).startsWith(word);
  const found = term
    ? sortRecipes(filterRecipes(on.recipes, { ...NO_FILTER, query }), "name")
        .toSorted((a, b) => Number(starts(b)) - Number(starts(a)))
        .slice(0, 6)
    : sortRecipes(on.recipes, "cooked").slice(0, 4);
  const recipes = found.map((recipe): Command => {
    const { id, name, mealTypes, drawing, totalMin } = recipe;
    const food = matchedFood(recipe, query);
    return {
      id: `recipe-${id}`,
      group: term ? "Recipes" : "Recently cooked",
      mark: (
        <span className={styles.palArt}>
          <DishTile drawing={drawing} meal={mealTypes[0]!} size="sm" />
        </span>
      ),
      label: <Marked text={name} word={word} />,
      detail: [
        `${on.number(Math.round(recipe.kcalPerServing))} kcal`,
        `${on.number(Math.round(recipe.proteinPerServing ?? 0))} g protein`,
        totalMin !== null && duration(totalMin),
        food && `with ${food}`,
      ]
        .filter(Boolean)
        .join(" · "),
      end: recipe.favourite && (
        <span className={styles.palHeart}>
          <Icon name="heart" />
        </span>
      ),
      run: () => on.onOpen(id),
    };
  });

  const foods = term
    ? on.foods.filter(({ name, secondName }) =>
        fold(`${name} ${secondName ?? ""}`).includes(term),
      )
    : [];
  const byFood = foods.slice(0, 3).map((food): Command => {
    const { id, name, category } = food;
    const { length } = on.recipes.filter((r) =>
      r.foods?.some((used) => used.name === name),
    );
    return {
      id: `food-${id}`,
      group: "Recipes by ingredient",
      mark: <FoodThumb category={category} size="sm" />,
      label: <Marked text={`Recipes with ${name}`} word={word} />,
      detail: length
        ? `${plural(length, "recipe")} use${length === 1 ? "s" : ""} it`
        : "No recipe uses it yet",
      end: <SourceTag food={foodsOf([food], [], []).foods[0]!} />,
      run: () => on.onFilters({ ...NO_FILTER, query: name }),
    };
  });

  return term && recipes.length
    ? [...recipes, ...byFood, ...actions]
    : [...actions, ...recipes, ...byFood];
}

const actionsOf = (on: Context): Action[] => [
  {
    label: "New recipe",
    detail: "Open the editor",
    icon: "add",
    shortcut: "N",
    run: on.onNew,
  },
  {
    label: "Search the library",
    detail: "By name or ingredient",
    icon: "search",
    shortcut: "/",
    run: on.onSearch,
  },
  {
    label: on.isList ? "Switch to grid view" : "Switch to list view",
    detail: "Remembered on this device",
    icon: on.isList ? "grid" : "list",
    shortcut: "G",
    run: on.onView,
  },
  {
    label: on.isSelecting ? "Stop selecting" : "Select recipes",
    detail: "Favourite or delete several at once",
    icon: "select",
    shortcut: "S",
    run: on.onSelect,
  },
  ...MealType.options.map((meal) => ({
    label: `Show ${MEAL_NAMES[meal].toLowerCase()} recipes`,
    detail: "Meal type filter",
    icon: meal,
    run: () => on.onFilters({ meal }),
  })),
  ...(Object.keys(TAGS) as TagKey[]).map((tag) => ({
    label: `Filter: ${TAGS[tag].word}`,
    icon: TAG_ICONS[tag],
    run: () => on.onFilters({ tags: new Set([tag]) }),
  })),
  ...(Object.keys(SORTS) as Sort[]).map((sort) => ({
    label: `Sort: ${SORTS[sort].name.toLowerCase()}`,
    icon: "sort" as const,
    run: () => on.onSort(sort),
  })),
  {
    label: "Clear filters",
    detail: "Show every recipe",
    icon: "close",
    run: () => on.onFilters(NO_FILTER),
  },
];
