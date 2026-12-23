import { type InputHTMLAttributes, type ReactNode, useId } from "react";
import dialog from "../shared/Dialog.module.css";
import styles from "./Dialogs.module.css";

type FieldProps = {
  label: string;
  isOptional?: boolean;
  /** Its error, under it. */
  problem?: string;
  /** Written inside, on the right: "€", "g". */
  unit?: string;
  large?: boolean;
  /** Under it: a hint. */
  children?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>;

/** A text field of a dialog. */
export function TextField({
  label,
  isOptional,
  problem = "",
  unit,
  large,
  children,
  ...input
}: FieldProps) {
  const id = useId();
  const field = (
    <input
      type="text"
      autoComplete="off"
      {...input}
      id={id}
      className={`${styles.inp} ${large ? styles.inpTitle : ""}`}
      aria-invalid={problem ? true : undefined}
      aria-describedby={`${id}-error`}
    />
  );
  return (
    <div className={styles.fld}>
      <label className={`${dialog.lbl} ${styles.lbl}`} htmlFor={id}>
        {label}
        {isOptional && <small> (optional)</small>}
      </label>
      {unit ? (
        <div className={styles.unitbox}>
          {field}
          <span>{unit}</span>
        </div>
      ) : (
        field
      )}
      <p
        className={`${dialog.err} ${styles.err}`}
        id={`${id}-error`}
        aria-live="polite"
      >
        {problem}
      </p>
      {children}
    </div>
  );
}

/** "1,5" → 1.5. NaN when it isn't a number. */
export const parseNumber = (text: string) =>
  Number(text.trim().replace(/\s/g, "").replace(",", ".") || NaN);
