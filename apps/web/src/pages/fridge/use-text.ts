import type { Ingredient } from "@nutrigo/shared";
import { useEUR, useLocale } from "../../locale.tsx";
import { fullDate } from "../shared/dates.ts";
import { unitGrams, unitOf } from "./fridge.ts";

/** Writes amounts and prices in the saved locale. */
export function useText() {
  const locale = useLocale();
  const number = (n: number, digits = 0) =>
    n.toLocaleString(locale, { maximumFractionDigits: digits });
  return {
    money: useEUR(),
    /** Grams in the food's own unit, so that all its amounts compare: "150 g", "2,5 pc", "<1 g". */
    amount(food: Ingredient, grams: number, unit = unitOf(food)) {
      const value = grams / unitGrams(food, unit);
      const [digits, least] = unit === "piece" ? [1, 0.1] : [0, 1];
      const text =
        value > 0 && value < least
          ? `<${number(least, digits)}`
          : number(value, digits);
      return `${text} ${unit === "piece" ? "pc" : unit}`;
    },
  };
}
export type Text = ReturnType<typeof useText>;

/** "22 Oct" */
export const dayMonth = (date: string) =>
  fullDate(date).split(" ").slice(1, 3).join(" ");
