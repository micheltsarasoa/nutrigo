import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import styles from "../shared/BulkBar.module.css";
import type { LibraryRecipe } from "./library.ts";

type Props = {
  selected: LibraryRecipe[];
  /** How many cards are shown. */
  count: number;
  onAll: (all: boolean) => void;
  onFavourite: (favourite: boolean) => void;
  onDelete: () => void;
  onDone: () => void;
};

/** What to do with the selected recipes, at the bottom of the screen. */
export function BulkBar({
  selected,
  count,
  onAll,
  onFavourite,
  onDelete,
  onDone,
}: Props) {
  const hasAll = count > 0 && selected.length === count;
  const areFavourites =
    selected.length > 0 && selected.every(({ favourite }) => favourite);
  const ghost = `${ui.btn} ${ui.btnGhost} ${styles.btn} ${styles.btnGhost}`;
  return (
    <div className={styles.bulkbar} role="region" aria-label="Selection">
      <span className={styles.bulkbarN} role="status">
        <b>{selected.length}</b>
        <span>
          {selected.length === 1 ? "recipe selected" : "recipes selected"}
        </span>
      </span>
      <button
        type="button"
        className={ghost}
        aria-keyshortcuts={hasAll ? undefined : "A"}
        onClick={() => onAll(!hasAll)}
      >
        {hasAll ? "Clear selection" : `Select all ${count}`}
      </button>
      <span className={styles.sep} aria-hidden="true" />
      <button
        type="button"
        className={ghost}
        disabled={!selected.length}
        onClick={() => onFavourite(!areFavourites)}
      >
        <Icon name="heart" />
        <span>{areFavourites ? "Unfavourite" : "Favourite"}</span>
      </button>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnDanger} ${styles.btn}`}
        disabled={!selected.length}
        aria-keyshortcuts="Delete Backspace"
        onClick={onDelete}
      >
        <Icon name="trash" />
        Delete
      </button>
      <button
        type="button"
        className={ghost}
        aria-keyshortcuts="Escape"
        onClick={onDone}
      >
        Done{" "}
        <kbd className={ui.kbd} aria-hidden="true">
          Esc
        </kbd>
      </button>
    </div>
  );
}
