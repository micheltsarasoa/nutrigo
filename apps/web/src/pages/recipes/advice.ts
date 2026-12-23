import { inRecipeSweetSpot, type MealType } from "@nutrigo/shared";
import { percent } from "../shared/day.ts";
import { plural } from "../shared/plural.ts";
import { type LibraryRecipe, proteinShare, TAGS } from "./library.ts";

export const isSweet = ({ kcalPerServing, proteinPerServing }: LibraryRecipe) =>
  inRecipeSweetSpot(kcalPerServing, proteinPerServing ?? 0);

export type Advice = {
  /** With **bold** parts. */
  text: string;
  button: string;
  action:
    { kind: "new" } | { kind: "health" } | { kind: "protein"; meal: MealType };
};

const PLURAL = {
  breakfast: "Breakfasts",
  lunch: "Lunches",
  dinner: "Dinners",
};

/** The sentence of the green card: the meal with the least protein, if some of its recipes have more. */
export function libraryAdvice(recipes: LibraryRecipe[]): Advice {
  if (!recipes.length)
    return {
      text: "**Start with one dish you cook every week.** The map fills in as you add recipes.",
      button: "New recipe",
      action: { kind: "new" },
    };
  const [low] = (["breakfast", "lunch", "dinner"] as const)
    .map((meal) => {
      const own = recipes.filter((r) => r.mealTypes.includes(meal));
      const total = own.reduce((sum, r) => sum + proteinShare(r), 0);
      return {
        meal,
        count: own.length,
        share: total / own.length,
        high: own.filter(TAGS.protein.has).length,
      };
    })
    .filter(({ count }) => count >= 2)
    .sort((a, b) => a.share - b.share);
  if (low?.high) {
    const high =
      low.high === 1
        ? "1 high-protein one is"
        : `${low.high} high-protein ones are`;
    return {
      text: `${PLURAL[low.meal]} get **${percent(low.share, 1)} of their energy from protein**, the lowest of your meals. ${high} already here.`,
      button: "Show them",
      action: { kind: "protein", meal: low.meal },
    };
  }
  return {
    text: `**${plural(recipes.filter(isSweet).length, "recipe")} in the sweet spot.** Sort by health score to see the best first.`,
    button: "Sort by health",
    action: { kind: "health" },
  };
}
