import {
  type Category,
  type Ingredient,
  type ItemUnit,
  type ShoppingItem,
} from "@nutrigo/shared";
import { useId, useState } from "react";
import { parseMoney } from "../../design-system/atoms/MoneyField/parse-money.ts";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { fold } from "../../shell/fold.ts";
import ui from "../../shell/ui.module.css";
import dialog from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import { CATEGORIES, categoryInfo } from "../shared/categories.ts";
import styles from "./Dialogs.module.css";
import { parseNumber, TextField } from "./Fields.tsx";
import { guessCategory, startsLike } from "./match.ts";
import { useAmounts } from "./use-amounts.ts";

const UNITS: { unit: ItemUnit; name: string }[] = [
  { unit: "piece", name: "pieces" },
  { unit: "pack", name: "packs" },
  { unit: "g", name: "g" },
  { unit: "ml", name: "ml" },
];

export type OwnItem = {
  label: string;
  category: Category;
  quantity: number;
  unit: ItemUnit;
  note: string | null;
  estCostCents: number | null;
};

type Props = {
  /** The item to edit. Without it, the dialog adds one. */
  item?: ShoppingItem;
  /** The name to start with. */
  name?: string;
  weekName: string;
  /** What is on the list already. */
  items: ShoppingItem[];
  foods: Ingredient[];
  onSave: (item: OwnItem) => void;
  onDelete: () => void;
  /** Shows an item of the list. */
  onShow: (item: ShoppingItem) => void;
  onClose: () => void;
};

/** Adds an item of your own to the list, or edits it. */
export function ItemDialog({
  item,
  name = "",
  weekName,
  items,
  foods,
  onSave,
  onDelete,
  onShow,
  onClose,
}: Props) {
  const { amount, money, quantity } = useAmounts();
  const unitId = useId();
  const [draft, setDraft] = useState({
    label: item?.label ?? name,
    quantity: amountText(item ? item.quantity : 1),
    unit: item?.unit ?? ("piece" as ItemUnit),
    price: item?.estCostCents == null ? "" : amount(item.estCostCents),
    category: item?.category ?? guessCategory(name, foods),
    note: item?.note ?? "",
  });
  const change = (some: Partial<typeof draft>) =>
    setDraft((all) => ({ ...all, ...some }));
  /** The errors show once the owner tried to save. */
  const [tried, setTried] = useState(false);

  const label = draft.label.trim();
  const count = parseNumber(draft.quantity);
  const price = parseMoney(draft.price);
  const problems = {
    label: label ? "" : "Give the item a name, like “Kitchen paper”.",
    quantity:
      count > 0 && count <= 99_999
        ? ""
        : "Enter a quantity above 0, like 1 or 500.",
    price: Number.isNaN(price) ? "Enter an amount like 2,89." : "",
  };
  const shown = tried ? problems : { label: "", quantity: "", price: "" };

  const double = items.find(
    (other) => other.id !== item?.id && fold(other.label) === fold(label),
  );
  const match = item || double ? undefined : startsLike(label, foods);

  function rename(text: string) {
    const food = item ? undefined : startsLike(text, foods);
    change({ label: text, ...(food && { category: food.category }) });
  }
  function save() {
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    onSave({
      label,
      category: draft.category,
      quantity: count,
      unit: draft.unit,
      note: draft.note.trim() || null,
      estCostCents: price,
    });
  }
  return (
    <Dialog
      className={dialog.isSm}
      icon="add"
      title={item ? "Edit item" : "Add an item"}
      sub={
        item
          ? `On the ${weekName} list`
          : `To the ${weekName} list: anything the plan doesn’t cover`
      }
      action={{
        label: item ? "Save" : "Add to list",
        icon: "check",
        disabled: false,
      }}
      footStart={
        item && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnDangerText}`}
            onClick={onDelete}
          >
            <Icon name="trash" />
            Delete
          </button>
        )
      }
      footEnd={
        <span className={styles.edfootHint}>
          <kbd className={ui.kbd}>Enter</kbd> save
        </span>
      }
      onSubmit={save}
      onClose={onClose}
    >
      <div className={dialog.dlgPad}>
        <TextField
          label="Item"
          large
          maxLength={60}
          placeholder="e.g. Kitchen paper"
          value={draft.label}
          problem={shown.label}
          onChange={(event) => rename(event.target.value)}
        >
          <p className={styles.namehint} aria-live="polite">
            {double && (
              <>
                <Icon name="alert" />
                <span>
                  <b>{double.label}</b> is already on the list.
                </span>
                <button type="button" onClick={() => onShow(double)}>
                  Show it
                </button>
              </>
            )}
            {match && (
              <>
                <Icon name="spark" />
                <span>
                  Matched <b>{match.name}</b> in your ingredients: aisle set to{" "}
                  {categoryInfo(match.category).name}
                  {match.priceCents != null &&
                    match.pricePackQty &&
                    `, ${money(match.priceCents)} for ${quantity(match.pricePackQty, match.pricePackUnit ?? null)}`}
                  .
                </span>
                {match.priceCents != null && match.pricePackQty && (
                  <button
                    type="button"
                    onClick={() =>
                      change({
                        price: amount(match.priceCents!),
                        quantity: amountText(match.pricePackQty!),
                        unit: match.pricePackUnit!,
                      })
                    }
                  >
                    Use that price
                  </button>
                )}
              </>
            )}
          </p>
        </TextField>
        <div className={styles.frow3}>
          <TextField
            label="Quantity"
            inputMode="decimal"
            placeholder="1"
            value={draft.quantity}
            problem={shown.quantity}
            onChange={(event) => change({ quantity: event.target.value })}
          />
          <div className={styles.fld}>
            <label className={`${dialog.lbl} ${styles.lbl}`} htmlFor={unitId}>
              Unit
            </label>
            <select
              id={unitId}
              className={styles.inp}
              value={draft.unit}
              onChange={(event) =>
                change({ unit: event.target.value as ItemUnit })
              }
            >
              {UNITS.map(({ unit, name }) => (
                <option key={unit} value={unit}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <TextField
            label="Price"
            isOptional
            unit="€"
            inputMode="decimal"
            placeholder="2,89"
            value={draft.price}
            problem={shown.price}
            onChange={(event) => change({ price: event.target.value })}
          />
        </div>
        <fieldset className={dialog.fs}>
          <legend className={dialog.lbl}>Aisle</legend>
          <div className={styles.catpick}>
            {CATEGORIES.map(({ key, name, colour }) => (
              <label key={key} className={colour}>
                <input
                  type="radio"
                  name="aisle"
                  checked={draft.category === key}
                  onChange={() => change({ category: key })}
                />
                <span>
                  <Icon name={`food-${key}`} />
                </span>
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <TextField
          label="Note"
          isOptional
          maxLength={80}
          placeholder="Brand, size, where it is"
          value={draft.note}
          onChange={(event) => change({ note: event.target.value })}
        />
      </div>
    </Dialog>
  );
}

const amountText = (quantity: number | null) =>
  String(quantity ?? "").replace(".", ",");
