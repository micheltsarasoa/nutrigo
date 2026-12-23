import type { MealType } from "@nutrigo/shared";
import ui from "../../shell/ui.module.css";

/** The class that sets a meal's colours: --m, --m-soft and --m-ink. */
export const MEAL_COLOUR: Record<MealType, string | undefined> = {
  breakfast: ui.mBreakfast,
  lunch: ui.mLunch,
  snack: ui.mSnacks,
  dinner: ui.mDinner,
};
