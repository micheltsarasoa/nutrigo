import ui from "../../shell/ui.module.css";
import dialog from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import { useNumber } from "../../locale.tsx";
import { type changesOf, type Key, NAMES } from "./draft.ts";
import styles from "./SettingsDialog.module.css";

type Props = {
  /** The page that was asked for. */
  to: string;
  changes: ReturnType<typeof changesOf>;
  /** The fields to fix before a save. */
  problems: Key[];
  onDiscard: () => void;
  onSave: () => void;
  onClose: () => void;
};

/** `#leave-dlg` of the prototype: another page was asked for, with a draft. */
export function LeaveDialog({
  to,
  changes,
  problems,
  onDiscard,
  onSave,
  onClose,
}: Props) {
  const number = useNumber();
  const text = (key: Key, value: number | null) =>
    value === null
      ? "empty"
      : `${number(value)} ${key === "kcal" ? "kcal" : "g"}`;
  return (
    <Dialog
      className={`${dialog.isSm} ${styles.isLeave}`}
      icon="alert"
      title="Leave with unsaved targets?"
      sub={`You were heading to ${to}. These changes aren’t saved:`}
      footStart={
        <button
          type="button"
          className={`${ui.btn} ${ui.btnDangerText}`}
          onClick={onDiscard}
        >
          Discard and leave
        </button>
      }
      cancel="Keep editing"
      action={{ label: "Save and leave", disabled: problems.length > 0 }}
      onSubmit={onSave}
      onClose={onClose}
    >
      <div className={dialog.dlgPad}>
        <ul className={styles.leaveList}>
          {changes.map(({ key, from, to }) => (
            <li key={key}>
              <span>{NAMES[key]}</span>
              <span>
                <s>{text(key, from)}</s> → <b>{text(key, to)}</b>
              </span>
            </li>
          ))}
          {problems.length > 0 && (
            <li>
              <span>Fields to fix</span>
              <b>{problems.map((key) => NAMES[key]).join(", ")}</b>
            </li>
          )}
        </ul>
      </div>
    </Dialog>
  );
}
