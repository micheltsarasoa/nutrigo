import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import type { changesOf } from "./draft.ts";
import styles from "./SaveBar.module.css";

type Props = {
  changes: ReturnType<typeof changesOf>;
  isSaving: boolean;
  /** A save that failed. */
  problem: string | null;
  onDiscard: () => void;
  onSave: () => void;
};

/** At the bottom while the targets are not saved: what changed. */
export function SaveBar({
  changes,
  isSaving,
  problem,
  onDiscard,
  onSave,
}: Props) {
  const number = useNumber();
  return (
    <div
      className={`${styles.savebar} ${problem ? styles.isErr : ""}`}
      role="region"
      aria-label="Unsaved targets"
    >
      <span className={styles.savebarDot} aria-hidden="true" />
      <span
        className={`${styles.savebarT} ${problem ? styles.isErr : ""}`}
        role={problem ? "alert" : undefined}
      >
        <b>
          {problem ? "Couldn’t save" : isSaving ? "Saving…" : "Unsaved targets"}
        </b>
        <small>
          {problem ??
            (changes
              .map(({ key, from, to }) =>
                [
                  key,
                  from === null ? "not set" : number(from),
                  "→",
                  to === null
                    ? "empty"
                    : `${number(to)} ${key === "kcal" ? "kcal" : "g"}`,
                ].join(" "),
              )
              .join(" · ") ||
              "Values changed")}
        </small>
      </span>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${styles.btn} ${styles.btnGhost}`}
        disabled={isSaving}
        onClick={onDiscard}
      >
        Discard
      </button>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnPrimary} ${styles.btn}`}
        disabled={isSaving}
        onClick={onSave}
      >
        {problem ? "Retry" : "Save targets"}{" "}
        <kbd className={ui.kbd} aria-hidden="true">
          Ctrl S
        </kbd>
      </button>
    </div>
  );
}
