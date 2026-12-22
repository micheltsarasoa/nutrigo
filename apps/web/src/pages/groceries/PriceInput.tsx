import type { KeyboardEvent } from "react";
import { parseMoney } from "../../design-system/atoms/MoneyField/parse-money.ts";
import styles from "./List.module.css";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  label: string;
  /** In cents. */
  value: number | null;
  /** Shown while it is empty. */
  estimate: number | null;
  onChange: (cents: number | null) => void;
};

/** The price paid, in euros. Saved with Enter or when leaving it; Esc puts the old one back. */
export function PriceInput({ label, value, estimate, onChange }: Props) {
  const { amount } = useAmounts();
  const saved = value === null ? "" : amount(value);
  function save(input: HTMLInputElement) {
    const cents = parseMoney(input.value);
    input.toggleAttribute("aria-invalid", Number.isNaN(cents));
    if (Number.isNaN(cents) || cents === value) return;
    onChange(cents);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") event.currentTarget.value = saved;
    if (event.key === "Enter" || event.key === "Escape")
      event.currentTarget.blur();
  }
  return (
    <div className={`${styles.money} ${value === null ? "" : styles.hasV}`}>
      <input
        key={saved} // a price changed elsewhere replaces the text
        className={styles.moneyIn}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        placeholder={amount(estimate ?? 0)}
        defaultValue={saved}
        onBlur={(event) => save(event.currentTarget)}
        onKeyDown={onKeyDown}
      />
      <span>€</span>
    </div>
  );
}
