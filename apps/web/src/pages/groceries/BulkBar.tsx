import type { ShoppingItem } from "@nutrigo/shared";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import styles from "../shared/BulkBar.module.css";
import { statusOf } from "./list.ts";
import type { GroceryActions } from "./use-grocery-actions.ts";

type Props = {
  selected: ShoppingItem[];
  /** Every row shown is selected. */
  hasAll: boolean;
  onSelectAll: () => void;
  onClose: () => void;
  actions: GroceryActions;
};

/** What to do with the selected rows, at the bottom of the screen. */
export function BulkBar({
  selected,
  hasAll,
  onSelectAll,
  onClose,
  actions,
}: Props) {
  /** The plan's items can't be deleted: they would come back. */
  const deletable = selected.filter(
    (item) => item.ingredientId === null || item.noLongerInPlan,
  );
  const button = (
    label: string,
    icon: IconName,
    disabled: boolean,
    run: () => void,
  ) => (
    <button
      type="button"
      className={`${ui.btn} ${ui.btnGhost} ${styles.btn} ${styles.btnGhost}`}
      disabled={disabled}
      onClick={run}
    >
      <Icon name={icon} />
      {label}
    </button>
  );
  const areAll = (status: string) =>
    selected.every((item) => statusOf(item) === status);
  return (
    <div className={styles.bulkbar} role="region" aria-label="Selection">
      <span className={styles.bulkbarN} role="status">
        <b>{selected.length}</b>
        <span>selected</span>
      </span>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${styles.btn} ${styles.btnGhost}`}
        onClick={onSelectAll}
      >
        {hasAll ? "Unselect shown" : "Select all shown"}
      </button>
      <span className={styles.sep} aria-hidden="true" />
      {button(
        "Mark purchased",
        "check",
        selected.every((item) => statusOf(item) !== "pending"),
        () => void actions.tickMany(selected),
      )}
      {button(
        "Mark pending",
        "blank",
        areAll("pending"),
        () => void actions.backToPending(selected),
      )}
      {button(
        "At home",
        "home",
        selected.every((item) => item.atHome || item.ingredientId === null),
        () => void actions.setHome(selected, true),
      )}
      <button
        type="button"
        className={`${ui.btn} ${ui.btnDanger} ${styles.btn}`}
        disabled={!deletable.length}
        onClick={() => void actions.remove(deletable)}
      >
        <Icon name="trash" />
        {deletable.length
          ? `Delete ${deletable.length} manual`
          : "No manual items"}
      </button>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${styles.btn} ${styles.btnGhost}`}
        aria-keyshortcuts="Escape"
        onClick={onClose}
      >
        Clear <kbd className={ui.kbd}>Esc</kbd>
      </button>
    </div>
  );
}
