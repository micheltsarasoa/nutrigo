import type { MealType } from "@nutrigo/shared";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { isRecipe, type Food } from "../shared/foods.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import styles from "./DishThumb.module.css";

type Props = {
  food: Food;
  size: "sm" | "lg";
  /** Its colour behind a recipe. The recipe's first meal by default. */
  meal?: MealType;
};

/** The drawing of a recipe, or the coloured tile of an ingredient. */
export const DishThumb = ({
  food,
  size,
  meal = food.meals?.[0] ?? "dinner",
}: Props) =>
  isRecipe(food) ? (
    <span
      className={`${size === "lg" ? styles.artLg : styles.artSm} ${MEAL_COLOUR[meal]}`}
      aria-hidden="true"
    >
      <DishDrawing drawing={food.drawing} meal={food.meals?.[0] ?? meal} />
    </span>
  ) : (
    <FoodThumb category={food.category} size={size} />
  );
