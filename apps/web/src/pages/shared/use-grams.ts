import { useLocale } from "../../locale.tsx";

/** Grams as text: whole from 10 g, with one decimal below. */
export function useGrams() {
  const locale = useLocale();
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const fine = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (grams: number) => (grams >= 10 ? whole : fine).format(grams);
}
