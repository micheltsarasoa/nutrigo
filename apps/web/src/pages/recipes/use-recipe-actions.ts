import {
  isoWeekOf,
  type RecipeDetail,
  RecipeInput,
  type RecipeSummary,
} from "@nutrigo/shared";
import { useState } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import { shortDate, weekday } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { plural } from "../shared/plural.ts";
import type { ToastAction } from "../shared/Toasts.tsx";
import { useToasts } from "../shared/use-toasts.ts";
import {
  changePlan,
  createRecipe,
  eraseRecipe,
  hideRecipes,
  markCooked,
  readRecipe,
  saveFavourites,
  saveRecipe,
  type Spot,
} from "./api.ts";

const FAILED = "Couldn’t save. Check the connection and try again.";

type Named = { id: number; name: string };
type Done = {
  text: string;
  icon: IconName;
  undo?: () => Promise<unknown>;
  action?: ToastAction;
};

type Context = {
  today: string;
  recipes: RecipeSummary[];
  /** Reads the recipes and the plan again. */
  onSaved: () => void;
  onEdit: (id: number) => void;
  /** It is not in the library any more. */
  onGone: (id: number) => void;
};

/** Everything the page can do to a recipe. Each action ends with a message and its Undo. */
export function useRecipeActions({
  today,
  recipes,
  onSaved,
  onEdit,
  onGone,
}: Context) {
  const number = useNumber();
  const { say, toasts, closeToast } = useToasts();
  const [saving, setSaving] = useState(false);
  /** For the open dialog: the messages are behind it. */
  const [problem, setProblem] = useState<string | null>(null);

  /** Gives what `save` made, or null when it failed. */
  async function act<T extends Done>(save: () => Promise<T>, inDialog = false) {
    setSaving(true);
    setProblem(null);
    try {
      const done = await save();
      const { text, icon, undo, action } = done;
      const back = async () => {
        await undo!();
        return { text: "Undone", icon: "undo" } as const;
      };
      say(text, icon, undo && (() => void act<Done>(back)), action);
      return done;
    } catch {
      if (inDialog) setProblem(FAILED);
      else say(FAILED, "alert");
      return null;
    } finally {
      onSaved();
      setSaving(false);
    }
  }

  const kcal = (recipe: RecipeDetail) =>
    `${number(Math.round(recipe.nutritionPerServing.kcal))} kcal a serving`;

  /** "Dahl (copy)", then "Dahl (copy) 2" */
  function copyName(name: string) {
    const base = `${name.slice(0, 90)} (copy)`;
    const isTaken = (name: string) => recipes.some((r) => r.name === name);
    let copy = base;
    for (let n = 2; isTaken(copy); n++) copy = `${base} ${n}`;
    return copy;
  }

  const spotName = ({ date, slot }: Spot) =>
    `${date === today ? "Today" : weekday(date)} ${MEAL_NAMES[slot].toLowerCase()}`;

  return {
    saving,
    problem,
    clearProblem: () => setProblem(null),
    toasts,
    say,
    closeToast,

    favourite: (some: RecipeSummary[], value: boolean) =>
      act(async () => {
        const changed = some.filter((r) => (r.favourite ?? false) !== value);
        const ids = changed.map(({ id }) => id);
        await saveFavourites(ids, value);
        const one = some.length === 1 && `**${some[0]!.name}**`;
        return {
          text: one
            ? value
              ? `${one} is a favourite`
              : `Removed ${one} from favourites`
            : `${value ? "Added" : "Removed"} ${plural(some.length, "recipe")} ${value ? "to" : "from"} favourites`,
          icon: "heart",
          undo: () => saveFavourites(ids, !value),
        };
      }),

    rate: (recipe: RecipeDetail, rating: number) =>
      act(async () => {
        await saveRecipe(recipe.id, { ...recipe, rating });
        return {
          text: `Rated **${recipe.name}** ${plural(rating, "star")}`,
          icon: "star",
          undo: () => saveRecipe(recipe.id, recipe),
        };
      }),

    markCooked: ({ id, name }: Named) =>
      act(async () => {
        const before = await markCooked(id, today);
        return {
          text: `Marked **${name}** as cooked today`,
          icon: "chef",
          undo: () => markCooked(id, before),
        };
      }),

    duplicate: ({ id, name }: Named) =>
      act(async () => {
        const original = RecipeInput.parse(await readRecipe(id));
        const copy = await createRecipe({ ...original, name: copyName(name) });
        return {
          text: `Duplicated as **${copy.name}**`,
          icon: "copy",
          undo: () => eraseRecipe(copy.id),
          action: { label: "Edit", run: () => onEdit(copy.id) },
        };
      }),

    remove: (some: RecipeSummary[]) =>
      act(async () => {
        const ids = some.map(({ id }) => id);
        const bringBack = await hideRecipes(ids);
        ids.forEach(onGone);
        const meals = some.flatMap((r) => r.plannedMeals).length;
        const what =
          some.length === 1
            ? `**${some[0]!.name}**`
            : plural(some.length, "recipe");
        return {
          text: `Deleted ${what}${meals ? ` and ${plural(meals, "planned meal")}` : ""}`,
          icon: "trash",
          undo: bringBack,
        };
      }, true),

    addToPlan: ({ id, name }: Named, spot: Spot, servings: number) =>
      act(async () => {
        const isPast = spot.date < today;
        const row = { ...spot, recipeId: id, ingredientId: null, servings };
        const eaten = {
          eatenAt: new Date().toISOString(),
          eatenServings: servings,
        };
        const remove = await changePlan({
          put: [{ ...row, ...(isPast && eaten) }],
          remove: [],
        });
        const week = isoWeekOf(spot.date);
        const where =
          week === isoWeekOf(today)
            ? spotName(spot)
            : `${shortDate(spot.date)} ${MEAL_NAMES[spot.slot].toLowerCase()}`;
        return {
          text: `Added **${name}** to ${where}${servings === 1 ? "" : ` · ${servings} servings`}`,
          icon: "add",
          undo: () => changePlan({ put: [], remove }),
          action: { label: "See plan", run: () => navigate(`/plan/${week}`) },
        };
      }, true),

    create: (input: RecipeInput) =>
      act(async () => {
        const recipe = await createRecipe(input);
        return {
          recipe,
          text: `Created **${recipe.name}** · ${kcal(recipe)}`,
          icon: "add",
          undo: async () => {
            await eraseRecipe(recipe.id);
            onGone(recipe.id);
          },
        };
      }, true),

    update: (old: RecipeDetail, input: RecipeInput) =>
      act(async () => {
        const recipe = await saveRecipe(old.id, input);
        return {
          recipe,
          text: `Saved **${recipe.name}** · ${kcal(recipe)}`,
          icon: "edit",
          undo: () => saveRecipe(old.id, old),
        };
      }, true),
  };
}
