import { useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { navigate } from "../../router.ts";
import { fold } from "../../shell/fold.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import form from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import { type Row, sortRows } from "./fridge.ts";
import styles from "./FridgePage.module.css";
import { useText } from "./use-text.ts";

type Props = {
  rows: Row[];
  onPick: (row: Row) => void;
  onClose: () => void;
};

/** Which food to add. Enter takes the first one. */
export function PickerDialog({ rows, onPick, onClose }: Props) {
  const { amount } = useText();
  const [query, setQuery] = useState("");
  const found = sortRows(
    rows.filter(
      ({ food }) =>
        !food.archivedAt &&
        fold(`${food.name} ${food.secondName ?? ""}`).includes(fold(query)),
    ),
    "Name",
  );
  return (
    <Dialog
      className={form.isSm}
      icon="add"
      title="Add to stock"
      sub="Choose an ingredient from your catalogue."
      footStart={
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost}`}
          onClick={() => navigate("/ingredients/new?fridge")}
        >
          New ingredient
        </button>
      }
      onSubmit={() => found[0] && onPick(found[0])}
      onClose={onClose}
    >
      <div className={`${form.dlgPad} ${styles.pad}`}>
        <label className={ui.field}>
          <Icon name="search" />
          <input
            type="search"
            autoComplete="off"
            placeholder="Search by name…"
            aria-label="Find an ingredient"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className={styles.choices}>
          {found.map((row) => (
            <button
              key={row.food.id}
              type="button"
              className={styles.details}
              onClick={() => onPick(row)}
            >
              <FoodThumb category={row.food.category} size="sm" />
              <span>
                <b>{row.food.name}</b>
                <small>
                  {categoryInfo(row.food.category).name} ·{" "}
                  {row.inStock
                    ? `${amount(row.food, row.inStock)} in stock`
                    : "Not in stock"}
                </small>
              </span>
              <Icon name="add" />
            </button>
          ))}
          {!found.length && (
            <p className={styles.muted}>
              No matches. Create it in Ingredients first.
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
