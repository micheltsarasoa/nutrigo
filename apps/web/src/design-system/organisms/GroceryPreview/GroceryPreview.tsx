import { formatEUR, type GroceryScope } from "@nutrigo/shared";
import { Button } from "../../atoms/Button/index.ts";
import { Field } from "../../atoms/Field/index.ts";
import { Select } from "../../atoms/Select/index.ts";
import { Card } from "../../atoms/Card/index.ts";
import { useLocale } from "../../../locale.tsx";
import styles from "./GroceryPreview.module.css";

export type ListPreview = {
  mode: "create" | "regenerate";
  scope: GroceryScope;
  added: number;
  removed: number;
  changed?: number;
  estimatedCents: number;
  items: {
    label: string;
    quantity: number | null;
    unit: string | null;
    estCostCents: number | null;
  }[];
};

export function GroceryPreview({
  preview,
  scope,
  onScope,
  onApply,
  onCancel,
  error,
  saving,
}: {
  preview?: ListPreview;
  scope?: GroceryScope;
  onScope?: (scope: GroceryScope) => void;
  onApply: () => void;
  onCancel: () => void;
  error?: string | null;
  saving?: boolean;
}) {
  const locale = useLocale();
  return (
    <Card title="Review grocery list">
      {scope && (
        <Select
          label="Include"
          value={scope}
          onChange={(event) => onScope?.(event.target.value as GroceryScope)}
          options={[
            { value: "week", text: "Whole week" },
            { value: "remaining", text: "Remaining meals" },
          ]}
        />
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !preview ? (
        <p role="status">Preparing the preview…</p>
      ) : (
        <>
          <p>
            {preview.items.length} items ·{" "}
            {formatEUR(preview.estimatedCents, locale)} estimated
          </p>
          <p>
            {preview.added} added · {preview.removed} removed
            {!!preview.changed && ` · ${preview.changed} updated`}
          </p>
          <Field
            label="List preview"
            multiline
            readOnly
            rows={Math.min(8, Math.max(2, preview.items.length))}
            value={preview.items
              .map(({ label, quantity, unit }) =>
                quantity === null
                  ? label
                  : `${label} · ${quantity}${unit ? ` ${unit}` : ""}`,
              )
              .join("\n")}
          />
        </>
      )}
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          loading={saving}
          disabled={!preview || Boolean(error)}
          onClick={onApply}
        >
          {preview?.mode === "regenerate"
            ? "Update the list"
            : "Build the list"}
        </Button>
      </div>
    </Card>
  );
}
