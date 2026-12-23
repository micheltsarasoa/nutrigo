import { Category } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import { MenuButton } from "../shared/MenuButton.tsx";
import styles from "../shared/BulkBar.module.css";
import { type PantryFood, TAGS } from "./pantry.ts";

type Props = {
  selected: PantryFood[];
  /** Every row shown is selected. */
  hasAll: boolean;
  onAll: () => void;
  onCompare: () => void;
  onCategory: (category: Category) => void;
  onDelete: () => void;
  onDone: () => void;
};

/** What to do with the selected ingredients, at the bottom of the screen. */
export function BulkBar({
  selected,
  hasAll,
  onAll,
  onCompare,
  onCategory,
  onDelete,
  onDone,
}: Props) {
  const count = selected.length;
  const unused = selected.filter(TAGS.unused.has);
  const ghost = `${ui.btn} ${ui.btnGhost} ${styles.btn} ${styles.btnGhost}`;
  return (
    <div className={styles.bulkbar} role="region" aria-label="Selection">
      <span className={styles.bulkbarN} role="status">
        <b>{count}</b>
        <span>selected</span>
      </span>
      <button
        type="button"
        className={ghost}
        aria-keyshortcuts="A"
        onClick={onAll}
      >
        {hasAll ? "Unselect shown" : "Select all shown"}
      </button>
      <span className={styles.sep} aria-hidden="true" />
      <button
        type="button"
        className={ghost}
        disabled={count < 2 || count > 4}
        title={count < 2 ? "Select 2 to 4 rows to compare" : undefined}
        aria-keyshortcuts="C"
        onClick={onCompare}
      >
        <Icon name="compare" />
        <span>
          {count > 4
            ? "Compare (max 4)"
            : count < 2
              ? "Compare"
              : `Compare ${count}`}
        </span>
        <kbd className={ui.kbd} aria-hidden="true">
          C
        </kbd>
      </button>
      <MenuButton
        className={ghost}
        label="Category"
        title="Move to category"
        items={Category.options.map((category) => ({
          label: categoryInfo(category).name,
          dot: `var(--cat-${category}-ink)`,
          run: () => onCategory(category),
        }))}
      >
        <Icon name="food-others" />
        <span>Category</span>
      </MenuButton>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnDanger} ${styles.btn}`}
        disabled={!unused.length}
        onClick={onDelete}
      >
        <Icon name="trash" />
        <span>
          {unused.length ? `Delete ${unused.length} unused` : "All in recipes"}
        </span>
      </button>
      <button
        type="button"
        className={ghost}
        aria-keyshortcuts="Escape"
        onClick={onDone}
      >
        Clear{" "}
        <kbd className={ui.kbd} aria-hidden="true">
          Esc
        </kbd>
      </button>
    </div>
  );
}
