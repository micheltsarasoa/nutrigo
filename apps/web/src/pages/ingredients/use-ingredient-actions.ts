import {
  type Category,
  type Ingredient,
  IngredientInput,
  type NutritionSource,
} from "@nutrigo/shared";
import { useState } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { fold } from "../../shell/fold.ts";
import { categoryInfo } from "../shared/categories.ts";
import { plural } from "../shared/plural.ts";
import type { ToastAction } from "../shared/Toasts.tsx";
import { useToasts } from "../shared/use-toasts.ts";
import {
  changeFood,
  createFood,
  eraseFood,
  hideFoods,
  Refused,
  replaceFood,
  saveFood,
} from "./api.ts";
import {
  columnOf,
  type FieldKey,
  FIELDS,
  type PantryFood,
  SOURCES,
} from "./pantry.ts";
import type { Replacement } from "./ReplaceDialog.tsx";

const FAILED = "Couldn’t save. Check the connection and try again.";

type Done = {
  text: string;
  icon: IconName;
  undo?: () => Promise<unknown>;
  action?: ToastAction;
};

type Context = {
  foods: PantryFood[];
  /** Reads the ingredients and the recipes again. */
  onSaved: () => void;
  onEdit: (id: number) => void;
  onStock: (id: number) => void;
  /** It is not in the table any more. */
  onGone: (id: number) => void;
};

/** Everything the page can do to an ingredient. Each action ends with a message and its Undo. */
export function useIngredientActions({
  foods,
  onSaved,
  onEdit,
  onStock,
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
    } catch (error) {
      const why = error instanceof Refused ? error.message : FAILED;
      if (inDialog) setProblem(why);
      else say(why, "alert");
      return null;
    } finally {
      onSaved();
      setSaving(false);
    }
  }

  /** "Oats (copy)", then "Oats (copy) 2" */
  function copyName(name: string) {
    const base = `${name.slice(0, 90)} (copy)`;
    const isTaken = (name: string) =>
      foods.some((food) => fold(food.name) === fold(name));
    let copy = base;
    for (let n = 2; isTaken(copy); n++) copy = `${base} ${n}`;
    return copy;
  }
  const undoCreate = (id: number) => async () => {
    await eraseFood(id);
    onGone(id);
  };
  const kcal = (food: Ingredient) =>
    `${number(Math.round(food.kcal100g))} kcal per 100 g`;

  return {
    saving,
    problem,
    clearProblem: () => setProblem(null),
    toasts,
    say,
    closeToast,

    changeNumber: (food: PantryFood, key: FieldKey, value: number | null) =>
      act(async () => {
        const field = FIELDS[key];
        await changeFood(food.id, { [field]: value });
        const { name, unit } = columnOf(key);
        return {
          text: `**${food.name}**: ${name.toLowerCase()} ${value === null ? "emptied" : `${number(value)} ${unit}`}`,
          icon: "edit",
          undo: () => changeFood(food.id, { [field]: food[field] ?? null }),
        };
      }),

    fixKcal: (food: PantryFood) =>
      act(async () => {
        const kcal100g = Math.round(food.macroKcal);
        await changeFood(food.id, { kcal100g });
        return {
          text: `**${food.name}** now has the kcal of its macros: ${number(kcal100g)}`,
          icon: "check",
          undo: () => changeFood(food.id, { kcal100g: food.kcal100g }),
        };
      }),

    moveTo: (some: PantryFood[], category: Category) =>
      act(async () => {
        const moved = some.filter((food) => food.category !== category);
        const save = (to: (food: PantryFood) => Category) =>
          Promise.all(
            moved.map((food) => changeFood(food.id, { category: to(food) })),
          );
        await save(() => category);
        const what =
          some.length === 1
            ? `**${some[0]!.name}**`
            : plural(some.length, "ingredient");
        return {
          text: `Moved ${what} to ${categoryInfo(category).name}`,
          icon: `food-${category}`,
          undo: moved.length ? () => save((food) => food.category) : undefined,
        };
      }),

    duplicate: (food: PantryFood) =>
      act(async () => {
        const copy = await createFood({
          ...IngredientInput.parse(food),
          name: copyName(food.name),
        });
        return {
          copy,
          text: `Duplicated as **${copy.name}**`,
          icon: "copy",
          undo: undoCreate(copy.id),
          action: { label: "Edit", run: () => onEdit(copy.id) },
        };
      }),

    remove: (some: PantryFood[]) =>
      act(async () => {
        const ids = some.map(({ id }) => id);
        await hideFoods(ids);
        ids.forEach(onGone);
        return {
          text: `Deleted ${some.length === 1 ? `**${some[0]!.name}**` : plural(some.length, "unused ingredient")}`,
          icon: "trash",
          undo: () => hideFoods(ids, false),
        };
      }, true),

    replace: (food: PantryFood, { by, match, thenDelete }: Replacement) =>
      act(async () => {
        const putBack = await replaceFood(food.id, by.id, match);
        if (thenDelete) {
          try {
            await hideFoods([food.id]);
          } catch (error) {
            await putBack(); // all of it, or nothing
            throw error;
          }
          onGone(food.id);
        }
        return {
          text: `Replaced **${food.name}** with **${by.name}** in ${plural(food.recipes.length, "recipe")}${thenDelete ? ", then deleted it" : ""}`,
          icon: "swap",
          undo: async () => {
            if (thenDelete) await hideFoods([food.id], false);
            await putBack();
          },
        };
      }, true),

    create: (
      input: IngredientInput,
      origin: { source: NutritionSource; externalId: string } | null,
      isHidden: boolean,
    ) =>
      act(async () => {
        const food = await createFood(input, origin);
        return {
          food,
          text: `Added **${food.name}** · ${kcal(food)}${origin ? ` · from ${SOURCES[origin.source].name}` : ""}${isHidden ? " (hidden by your filters)" : ""}`,
          icon: "add",
          undo: undoCreate(food.id),
          action: { label: "Add to Fridge", run: () => onStock(food.id) },
        };
      }, true),

    update: (old: PantryFood, input: IngredientInput) =>
      act(async () => {
        const food = await saveFood(old.id, input);
        const uses = old.recipes.length;
        return {
          text: `Saved **${food.name}**${uses ? ` · ${plural(uses, "recipe")} updated` : ""}`,
          icon: "edit",
          undo: () => saveFood(old.id, old),
        };
      }, true),
  };
}
