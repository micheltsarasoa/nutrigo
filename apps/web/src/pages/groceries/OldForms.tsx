// The forms and the phone list of before. Step 4 replaces them with the prototype's dialogs.
import {
  Category,
  type ShoppingItem,
  type ShoppingItemInput,
} from "@nutrigo/shared";
import { useState } from "react";
import { Button } from "../../design-system/atoms/Button/index.ts";
import { Field } from "../../design-system/atoms/Field/index.ts";
import { MoneyField } from "../../design-system/atoms/MoneyField/index.ts";
import { Select } from "../../design-system/atoms/Select/index.ts";
import { GroceryList } from "../../design-system/organisms/GroceryList/index.ts";
import { useLocale } from "../../locale.tsx";
import { categoryInfo } from "./categories.ts";
import type { ItemPatch } from "./ItemRow.tsx";
import styles from "./OldForms.module.css";

const UNITS = [
  { value: "", text: "No unit" },
  { value: "g", text: "g" },
  { value: "ml", text: "ml" },
  { value: "piece", text: "piece" },
];

type AddFormProps = {
  onAdd: (input: ShoppingItemInput) => void;
  onClose: () => void;
};

export function AddForm({ onAdd, onClose }: AddFormProps) {
  const [draft, setDraft] = useState({
    label: "",
    category: "others",
    quantity: "",
    unit: "",
  });
  const field = (name: keyof typeof draft) => ({
    value: draft[name],
    onChange: (event: { target: { value: string } }) =>
      setDraft({ ...draft, [name]: event.target.value }),
  });
  return (
    <form
      className={styles.form}
      aria-label="Add item"
      onSubmit={(event) => {
        event.preventDefault();
        const quantity = Number(draft.quantity);
        onAdd({
          label: draft.label,
          category: draft.category as Category,
          quantity: quantity > 0 ? quantity : null,
          unit: (draft.unit || null) as ShoppingItem["unit"],
        });
      }}
    >
      <Field label="Name" required {...field("label")} />
      <Select
        label="Category"
        options={Category.options.map((key) => ({
          value: key,
          text: categoryInfo(key).name,
        }))}
        {...field("category")}
      />
      <Field label="Quantity (optional)" type="number" {...field("quantity")} />
      <Select label="Unit" options={UNITS} {...field("unit")} />
      <Button type="submit">Save item</Button>
      <Button variant="ghost" onClick={onClose}>
        Cancel
      </Button>
    </form>
  );
}

type CopiedTextProps = { text: string; onClose: () => void };

export const CopiedText = ({ text, onClose }: CopiedTextProps) => (
  <div className={styles.form}>
    <Field label="List as text" multiline value={text} readOnly rows={5} />
    <Button variant="ghost" onClick={onClose}>
      Done
    </Button>
  </div>
);

type PhoneListProps = {
  items: ShoppingItem[];
  weekLabel: string;
  query: string;
  onChange: (items: ShoppingItem[], patch: ItemPatch) => void;
  onAdd: () => void;
};

/** The list on a phone and in store mode. */
export function PhoneList({
  items,
  weekLabel,
  query,
  onChange,
  onAdd,
}: PhoneListProps) {
  const locale = useLocale();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const itemOf = (id: string) => items.find((item) => String(item.id) === id)!;
  const opened = openedId === null ? null : itemOf(openedId);
  return (
    <>
      <GroceryList
        state="ready"
        weekLabel={weekLabel}
        items={items.map((item) => ({
          id: String(item.id),
          name: item.label,
          category: categoryInfo(item.category).name,
          quantity: item.quantity,
          unit: item.unit,
          kcal: null,
          estCents: item.atHome ? null : item.estCostCents,
          actualCents: item.actualCostCents,
          purchased: item.purchasedAt !== null,
          manual: item.ingredientId === null,
          noLongerInPlan: item.noLongerInPlan === true,
          pendingSync: false,
          atHome: item.atHome,
        }))}
        query={query}
        locale={locale}
        onToggle={(id, purchased) => onChange([itemOf(id)], { purchased })}
        onOpen={setOpenedId}
        onAdd={onAdd}
        onInsights={() =>
          document.getElementById("insights-title")?.scrollIntoView()
        }
      />
      {opened && (
        <div
          role="group"
          aria-label={`Details of ${opened.label}`}
          className={styles.form}
        >
          <MoneyField
            label={`Actual price of ${opened.label}`}
            value={opened.actualCostCents}
            locale={locale}
            onChange={(cents) => onChange([opened], { actualCostCents: cents })}
          />
          {opened.ingredientId !== null && (
            <Button
              variant="ghost"
              onClick={() => {
                onChange([opened], { atHome: !opened.atHome });
                setOpenedId(null);
              }}
            >
              {opened.atHome ? "Put back on list" : "Already at home"}
            </Button>
          )}
          <Button variant="ghost" onClick={() => setOpenedId(null)}>
            Done
          </Button>
        </div>
      )}
    </>
  );
}
