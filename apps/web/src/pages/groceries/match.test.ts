import type { Ingredient } from "@nutrigo/shared";
import { describe, expect, it } from "vitest";
import { guessCategory, startsLike } from "./match.ts";

const FOODS = [
  { name: "Lait demi-écrémé", secondName: "milk", category: "dairy" },
  { name: "Œufs", secondName: "eggs", category: "protein" },
] as Ingredient[];

describe("an own item and the ingredients", () => {
  it("finds the ingredient that starts like the text", () => {
    expect(startsLike("lait", FOODS)?.name).toBe("Lait demi-écrémé");
    expect(startsLike("la", FOODS)).toBeUndefined(); // too short to say
    expect(startsLike("demi", FOODS)).toBeUndefined();
  });
  it("guesses the aisle from a name or a second name", () => {
    expect(guessCategory("Milk", FOODS)).toBe("dairy");
    expect(guessCategory("oeuf", FOODS)).toBe("protein");
    expect(guessCategory("Kitchen paper", FOODS)).toBe("others");
    expect(guessCategory("", FOODS)).toBe("others");
  });
});
