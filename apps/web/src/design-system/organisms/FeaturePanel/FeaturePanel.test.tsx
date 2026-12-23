import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { axeViolations } from "../../../axe.ts";
import { FeaturePanel } from "./FeaturePanel.tsx";

it("names its overview and pairs metrics with their values", async () => {
  const { container } = render(
    <main>
      <h1>Meal plan</h1>
      <FeaturePanel
        label="This week"
        title="Planning the week"
        metrics={[{ label: "Average", value: "1,950 kcal", detail: "Per day" }]}
        footer={<a href="/groceries">Open groceries</a>}
      />
    </main>,
  );
  const overview = within(screen.getByRole("region", { name: "This week" }));
  expect(
    overview.getByRole("heading", { name: "Planning the week" }),
  ).toBeTruthy();
  expect(overview.getByText("Average").nextElementSibling?.textContent).toBe(
    "1,950 kcalPer day",
  );
  expect(overview.getByRole("link", { name: "Open groceries" })).toBeTruthy();
  expect(await axeViolations(container)).toEqual([]);
});
