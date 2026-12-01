import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { axeViolations } from "../../../axe.ts";
import { Button } from "../../atoms/Button/index.ts";
import { PageHeader } from "./PageHeader.tsx";

it("exposes the page heading and preserves the action", async () => {
  const add = vi.fn();
  const { container } = render(
    <main>
      <PageHeader title="Meal plan" subtitle="Week 43">
        <Button onClick={add}>Add meal</Button>
      </PageHeader>
    </main>,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: "Meal plan" }),
  ).toBeTruthy();
  expect(screen.getByText("Week 43")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add meal" }));
  expect(add).toHaveBeenCalledOnce();
  expect(await axeViolations(container)).toEqual([]);
});
