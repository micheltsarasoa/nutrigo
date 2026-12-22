import ui from "../../shell/ui.module.css";
import { type Food, isRecipe } from "./foods.ts";

/** Where a food comes from: CIQUAL, RECIPE… */
export const SourceTag = ({ food }: { food: Food }) =>
  food.tag && (
    <span className={`${ui.src} ${isRecipe(food) ? ui.srcRecipe : ""}`}>
      {food.tag}
    </span>
  );
