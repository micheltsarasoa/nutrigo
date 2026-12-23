import {
  Category,
  type IngredientCandidate,
  type NutritionSource,
} from "@nutrigo/shared";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import type { Command } from "../../shell/palette-commands.ts";
import { categoryInfo } from "../shared/categories.ts";
import { type Action, actionCommands } from "../shared/food-commands.tsx";
import { Marked } from "../shared/Marked.tsx";
import { plural } from "../shared/plural.ts";
import { SourceMark } from "./bits.tsx";
import {
  type Filters,
  filterFoods,
  NO_FILTER,
  type PantryFood,
  type Sort,
  sortName,
  SORTS,
  type TagKey,
  TAGS,
  wordsOf,
} from "./pantry.ts";

type Context = {
  foods: PantryFood[];
  selectedCount: number;
  /** What CIQUAL has for the same text. */
  ciqual: IngredientCandidate[];
  isCompact: boolean;
  number: (n: number) => string;
  onOpen: (id: number) => void;
  onNew: () => void;
  onImport: (source: NutritionSource, query?: string) => void;
  onCompare: () => void;
  onSearch: () => void;
  onRows: () => void;
  /** Show the table after that. */
  onFilters: (change: Partial<Filters>) => void;
  onSort: (sort: Sort) => void;
};

/** What Ingredients adds to the command palette. */
export function ingredientCommands(query: string, on: Context): Command[] {
  const term = fold(query.trim());
  const word = wordsOf(query)[0] ?? "";
  const starts = ({ name }: PantryFood) => fold(name).startsWith(word);
  const found = term
    ? filterFoods(on.foods, { ...NO_FILTER, query })
        .toSorted(
          (a, b) =>
            Number(starts(b)) - Number(starts(a)) ||
            a.name.localeCompare(b.name, "fr"),
        )
        .slice(0, 6)
    : on.foods
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4);
  const foods = found.map((food): Command => ({
    id: `food-${food.id}`,
    group: term ? "Ingredients" : "Recently changed",
    mark: <FoodThumb category={food.category} size="sm" />,
    label: <Marked text={food.name} word={word} />,
    detail: `${on.number(Math.round(food.kcal100g))} kcal · ${on.number(food.protein100g)} g protein · ${categoryInfo(food.category).name} · in ${plural(food.recipes.length, "recipe")}`,
    end: <SourceMark food={food} />,
    run: () => on.onOpen(food.id),
  }));
  const isKnown = (food: IngredientCandidate) =>
    on.foods.some(
      ({ source, externalId, name }) =>
        (source === "ciqual" && externalId === food.externalId) ||
        fold(name) === fold(food.name),
    );
  const others = on.ciqual
    .filter((food) => !isKnown(food))
    .slice(0, 2)
    .map((food): Command => ({
      id: `ciqual-${food.externalId}`,
      group: "Not in your ingredients yet",
      mark: <FoodThumb category={food.category ?? "others"} size="sm" />,
      label: <Marked text={food.name} word={word} />,
      detail: `CIQUAL · ${on.number(Math.round(food.kcal100g ?? 0))} kcal · ${on.number(food.protein100g ?? 0)} g protein`,
      run: () => on.onImport("ciqual", query.trim()),
    }));
  const actions = actionCommands(actionsOf(on), term).slice(0, term ? 8 : 6);
  return term && foods.length
    ? [...foods, ...others, ...actions]
    : [...actions, ...foods, ...others];
}

const FILTERS: Record<TagKey, string> = {
  imported: "CIQUAL, Open Food Facts, AI estimates",
  unused: "In no recipe, safe to delete",
  protein: "Per 100 g",
  check: "kcal and macros disagree by more than 15%",
};

function actionsOf(on: Context): Action[] {
  const count = on.selectedCount;
  const canCompare = count >= 2 && count <= 4;
  return [
    {
      label: "New ingredient",
      detail: "Per 100 g, with a kcal check",
      icon: "add",
      shortcut: "N",
      run: on.onNew,
    },
    {
      label: "Import from CIQUAL",
      detail: "French food composition table",
      icon: "database",
      shortcut: "I",
      run: () => on.onImport("ciqual"),
    },
    {
      label: "Look up a barcode",
      detail: "Open Food Facts",
      icon: "barcode",
      run: () => on.onImport("off"),
    },
    {
      label: canCompare ? `Compare the ${count} selected` : "Compare",
      detail: canCompare ? "Side by side" : "Select 2 to 4 rows first",
      icon: "compare",
      shortcut: "C",
      run: on.onCompare,
    },
    {
      label: "Search the table",
      detail: "By name or other name",
      icon: "search",
      shortcut: "/",
      run: on.onSearch,
    },
    ...Category.options.map((category) => ({
      label: `Show ${categoryInfo(category).name.toLowerCase()}`,
      detail: "Category tab",
      icon: `food-${category}` as const,
      run: () => on.onFilters({ category }),
    })),
    ...(Object.keys(TAGS) as TagKey[]).map((tag) => ({
      label: `Filter: ${TAGS[tag].word}`,
      detail: FILTERS[tag],
      icon: TAGS[tag].icon,
      run: () => on.onFilters({ tags: new Set([tag]) }),
    })),
    ...SORTS.map((sort) => ({
      label: `Sort: ${sortName(sort).toLowerCase()}`,
      detail: "Sort the table",
      icon: "sort" as const,
      run: () => on.onSort(sort),
    })),
    {
      label: on.isCompact ? "Comfortable rows" : "Compact rows",
      detail: "Remembered on this device",
      icon: on.isCompact ? ("large-rows" as const) : ("rows" as const),
      shortcut: "V",
      run: on.onRows,
    },
    {
      label: "Clear filters",
      detail: "Show every ingredient",
      icon: "close",
      run: () => on.onFilters(NO_FILTER),
    },
  ];
}
