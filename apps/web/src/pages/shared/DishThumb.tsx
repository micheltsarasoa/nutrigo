import type { MealType } from "@nutrigo/shared";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { isRecipe, type Food } from "./foods.ts";
import { MEAL_COLOUR } from "./meal-colour.ts";
import { DishDrawing } from "./DishDrawing.tsx";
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
    <DishTile
      drawing={food.drawing}
      meal={food.meals?.[0] ?? meal}
      colour={meal}
      size={size}
    />
  ) : (
    <FoodThumb category={food.category} size={size} />
  );

type TileProps = {
  drawing: string | null | undefined;
  meal: MealType;
  /** The meal of its colour. */
  colour?: MealType;
  size: "sm" | "lg";
};

/** The drawing of a recipe on its colour. */
export const DishTile = ({ drawing, meal, colour = meal, size }: TileProps) => (
  <span
    className={`${size === "lg" ? styles.artLg : styles.artSm} ${MEAL_COLOUR[colour]}`}
    aria-hidden="true"
  >
    <DishDrawing drawing={drawing} meal={meal} />
  </span>
);
