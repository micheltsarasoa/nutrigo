import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { axeViolations } from "../../../axe.ts";
import { ActionList } from "./ActionList.tsx";

it("shows the details and runs only the selected action", async () => {
  const select = vi.fn();
  const { container } = render(
    <ActionList
      items={[
        { id: "1", label: "Oats", detail: "Ciqual · 370 kcal", run: select },
        { id: "2", label: "Rice", run: vi.fn() },
      ]}
    />,
  );
  expect(screen.getByText("Ciqual · 370 kcal")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Oats/ }));
  expect(select).toHaveBeenCalledOnce();
  expect(await axeViolations(container)).toEqual([]);
});
