import type { KeyboardEvent } from "react";
import { parseMoney } from "../../design-system/atoms/MoneyField/parse-money.ts";
import styles from "./List.module.css";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  label: string;
  /** In cents. */
  value: number | null;
  /** Of the field, to put the focus on it. */
  id: string;
  /** Shown while it is empty. */
  estimate: number | null;
  onChange: (cents: number | null) => void;
  onLeave: () => void;
};

/** The price paid, in euros. Saved with Enter or when leaving it; Esc puts the old one back. */
export function PriceInput({
  label,
  value,
  id,
  estimate,
  onChange,
  onLeave,
}: Props) {
  const { amount } = useAmounts();
  const saved = value === null ? "" : amount(value);
  function save(input: HTMLInputElement) {
    const cents = parseMoney(input.value);
    const isWrong = Number.isNaN(cents);
    input.setCustomValidity(isWrong ? "Enter an amount like 3,50." : "");
    input.toggleAttribute("aria-invalid", isWrong);
    if (isWrong) input.reportValidity();
    if (!isWrong && cents !== value) onChange(cents);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") event.currentTarget.value = saved;
    if (event.key === "Enter" || event.key === "Escape")
      // Back to the row, for the arrows.
      event.currentTarget.closest("tr")!.focus();
  }
  return (
    <div className={`${styles.money} ${value === null ? "" : styles.hasV}`}>
      <input
        key={saved} // a price changed elsewhere replaces the text
        className={styles.moneyIn}
        id={id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        placeholder={amount(estimate ?? 0)}
        defaultValue={saved}
        onBlur={(event) => {
          save(event.currentTarget);
          onLeave();
        }}
        onKeyDown={onKeyDown}
      />
      <span>€</span>
    </div>
  );
}
