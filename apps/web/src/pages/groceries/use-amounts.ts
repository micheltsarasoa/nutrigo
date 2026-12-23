import { useEUR, useLocale, useNumber } from "../../locale.tsx";

/** Writes money (in cents), percentages and quantities in the saved locale. */
export function useAmounts() {
  const locale = useLocale();
  const money = useEUR();
  const number = useNumber();
  const format = (options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, options).format;
  const euros = { style: "currency", currency: "EUR" } as const;
  const signDisplay = "exceptZero";
  const decimals = format({ minimumFractionDigits: 2, useGrouping: false });
  const roundEuros = format({ ...euros, maximumFractionDigits: 0 });
  const signedEuros = format({ ...euros, signDisplay });
  const signedPercent = format({
    style: "percent",
    minimumFractionDigits: 1,
    signDisplay,
  });
  return {
    /** "173,63 €" */
    money,
    /** "173,63" */
    amount: (cents: number) => decimals(cents / 100),
    /** "174 €" */
    roundMoney: (cents: number) => roundEuros(cents / 100),
    /** "+10,16 €" */
    signedMoney: (cents: number) => signedEuros(cents / 100),
    /** "+1,1 %" for 0.011 */
    signedPercent,
    /** "13 785" */
    number,
    /** "+70" */
    signed: format({ signDisplay, maximumFractionDigits: 0 }),
    /** "250 g", "3 pieces" */
    quantity: (quantity: number, unit: string | null) =>
      unit === "piece" || unit === "pack"
        ? `${number(quantity)} ${unit}${quantity === 1 ? "" : "s"}`
        : `${number(quantity)} ${unit ?? ""}`,
  };
}
export type Amounts = ReturnType<typeof useAmounts>;
