import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SearchPicker } from "./SearchPicker.tsx";

it("updates the query and lets the user choose a result using the keyboard", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const run = vi.fn();
  const edit = vi.fn();
  render(
    <SearchPicker
      title="Commands"
      query=""
      onQuery={edit}
      items={[{ id: "today", label: "Today", run }]}
      onClose={vi.fn()}
    />,
  );
  const field = screen.getByRole("textbox", { name: "Search" });
  fireEvent.change(field, { target: { value: "to" } });
  expect(edit).toHaveBeenCalledWith("to");
  fireEvent.keyDown(field, { key: "Enter" });
  expect(run).toHaveBeenCalledOnce();
});
