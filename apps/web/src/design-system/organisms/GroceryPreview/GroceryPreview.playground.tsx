import type { Demo } from "../../../playground/types.ts";
import { GroceryPreview } from "./GroceryPreview.tsx";

export default {
  title: "GroceryPreview",
  level: "organism",
  states: {
    loading: <GroceryPreview onCancel={() => {}} onApply={() => {}} />,
    list: (
      <GroceryPreview
        onCancel={() => {}}
        onApply={() => {}}
        scope="week"
        preview={{
          mode: "regenerate",
          scope: "week",
          added: 1,
          removed: 0,
          estimatedCents: 160,
          items: [
            { label: "Oats", quantity: 180, unit: "g", estCostCents: 160 },
          ],
        }}
      />
    ),
    error: (
      <GroceryPreview
        onCancel={() => {}}
        onApply={() => {}}
        error="Couldn’t load the preview."
      />
    ),
  },
} satisfies Demo;
