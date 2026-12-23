import { plural } from "../shared/plural.ts";
import type { PantryFood, TagKey } from "./pantry.ts";

export type Advice = {
  /** With **bold** parts. */
  text: string;
  button: string;
  action:
    | { kind: "import" }
    | { kind: "filter"; tag: TagKey }
    | { kind: "open"; id: number };
};

/** The sentence of the green card. `mostUsed` is the ingredient in the most recipes. */
export function pantryAdvice(
  foods: PantryFood[],
  mostUsed: PantryFood | undefined,
): Advice {
  if (!mostUsed)
    return {
      text: "**Start with what is in your cupboard.** Import it from CIQUAL to get the values right.",
      button: "Import",
      action: { kind: "import" },
    };
  const off = foods.filter(({ isOff }) => isOff);
  if (off.length)
    return {
      text: `**${plural(off.length, "ingredient")}** ${off.length === 1 ? "has kcal that differs" : "have kcal that differ"} from the macros by more than 15%: ${off.map(({ name }) => name).join(", ")}. Wine is expected: alcohol has 7 kcal per g.`,
      button: "Review them",
      action: { kind: "filter", tag: "check" },
    };
  const unused = foods.filter(({ recipes }) => !recipes.length).length;
  if (unused)
    return {
      text: `**${plural(unused, "ingredient")}** ${unused === 1 ? "is in no recipe. It is" : "are in no recipe. They are"} safe to delete.`,
      button: "Show them",
      action: { kind: "filter", tag: "unused" },
    };
  return {
    text: `Every ingredient is used and consistent. **${mostUsed.name}** is in ${plural(mostUsed.recipes.length, "recipe")}.`,
    button: "Open it",
    action: { kind: "open", id: mostUsed.id },
  };
}
