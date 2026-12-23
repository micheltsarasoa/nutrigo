import { type KeyboardEvent, useId, useRef, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { numberOf, numberText } from "../shared/number-of.ts";
import styles from "./Table.module.css";

type Props = {
  label: string;
  value: number | null;
  /** What is wrong with a text. */
  check: (text: string) => string | undefined;
  onSave: (value: number | null) => void;
  /** It lost the focus with a wrong number. */
  onRefused: (problem: string) => void;
  /** 1 or -1 goes on with the next or the previous number. */
  onClose: (move: 1 | 0 | -1) => void;
};

/** A number of the table while it is edited. Enter, Tab or a click elsewhere saves, Esc cancels. */
export function NumberInput({
  label,
  value,
  check,
  onSave,
  onRefused,
  onClose,
}: Props) {
  const [problem, setProblem] = useState<string>();
  const problemId = useId();
  const isDone = useRef(false);
  function finish(text: string | null, move: 1 | 0 | -1 = 0, isBlur = false) {
    if (isDone.current) return; // closing it also takes the focus away
    const wrong = text === null ? undefined : check(text);
    if (wrong && !isBlur) return setProblem(wrong);
    isDone.current = true;
    const next = text?.trim() ? numberOf(text) : null;
    if (wrong) onRefused(wrong);
    else if (text !== null && next !== value) onSave(next);
    onClose(move);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    event.stopPropagation();
    const text = event.currentTarget.value;
    if (event.key === "Enter") finish(text);
    if (event.key === "Escape") finish(null);
    if (event.key === "Tab") {
      event.preventDefault();
      finish(text, event.shiftKey ? -1 : 1);
    }
  }
  return (
    <span className={styles.ceditBox}>
      <input
        className={styles.cedit}
        aria-label={label}
        aria-invalid={Boolean(problem)}
        aria-describedby={problemId}
        inputMode="decimal"
        autoComplete="off"
        autoFocus
        defaultValue={numberText(value)}
        onFocus={(event) => event.target.select()}
        onInput={() => setProblem(undefined)}
        onKeyDown={onKeyDown}
        onBlur={(event) => finish(event.target.value, 0, true)}
      />
      <span id={problemId} className={styles.ceditErr} aria-live="polite">
        {problem && (
          <>
            <Icon name="alert" />
            {problem}
          </>
        )}
      </span>
    </span>
  );
}
