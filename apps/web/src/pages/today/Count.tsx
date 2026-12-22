import { useNumber } from "../../locale.tsx";
import { useCount } from "./use-count.ts";

/** A rounded figure that counts up or down to `value`. */
export function Count({ value }: { value: number }) {
  const number = useNumber();
  return number(Math.round(useCount(value)));
}
