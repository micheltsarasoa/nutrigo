import type { Category, Ingredient } from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";

/** The ingredient whose name starts like this text, from three letters on. */
export function startsLike(text: string, foods: Ingredient[]) {
  const typed = fold(text);
  if (typed.length < 3) return;
  return foods.find((food) => fold(food.name).startsWith(typed));
}

/** The aisle of the first ingredient with this text in its name, or "others". */
export function guessCategory(text: string, foods: Ingredient[]): Category {
  const typed = fold(text);
  if (typed.length < 3) return "others";
  const food = foods.find(
    ({ name, secondName }) =>
      fold(name).includes(typed) ||
      fold(secondName ?? "")
        .split(" ")
        .some((word) => word.startsWith(typed)),
  );
  return food?.category ?? "others";
}
