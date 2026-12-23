import { type KeyboardEvent, useRef } from "react";
import styles from "./Table.module.css";

type Props = {
  label: string;
  value: number | null;
  onSave: (value: number) => void;
  onClose: () => void;
};

/** A number of the table while it is edited. Enter or a click elsewhere saves, Esc cancels. */
export function NumberInput({ label, value, onSave, onClose }: Props) {
  const isDone = useRef(false);
  function finish(text: string | null) {
    if (isDone.current) return; // closing it also takes the focus away
    isDone.current = true;
    const next = text?.trim() ? Number(text.replace(",", ".")) : NaN;
    if (next >= 0 && next !== value) onSave(next);
    onClose();
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    event.stopPropagation();
    if (event.key === "Enter") finish(event.currentTarget.value);
    if (event.key === "Escape") finish(null);
  }
  return (
    <input
      className={styles.cedit}
      aria-label={label}
      inputMode="decimal"
      autoFocus
      defaultValue={value === null ? "" : String(value).replace(".", ",")}
      onFocus={(event) => event.target.select()}
      onKeyDown={onKeyDown}
      onBlur={(event) => finish(event.target.value)}
    />
  );
}
