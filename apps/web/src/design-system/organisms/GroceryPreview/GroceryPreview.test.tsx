import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { GroceryPreview } from "./GroceryPreview.tsx";

it("shows the proposed changes before applying them", () => {
  const apply = vi.fn();
  render(
    <GroceryPreview
      scope="week"
      onScope={vi.fn()}
      onCancel={vi.fn()}
      onApply={apply}
      preview={{
        mode: "regenerate",
        scope: "week",
        added: 1,
        removed: 0,
        estimatedCents: 120,
        items: [{ label: "Oats", quantity: 180, unit: "g", estCostCents: 120 }],
      }}
    />,
  );
  expect(screen.getByRole("textbox", { name: "List preview" })).toHaveProperty(
    "value",
    "Oats · 180 g",
  );
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Update the list" }));
  expect(apply).toHaveBeenCalledOnce();
});
