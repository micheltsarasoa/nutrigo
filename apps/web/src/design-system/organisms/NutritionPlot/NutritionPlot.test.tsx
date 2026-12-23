import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { NutritionPlot } from "./NutritionPlot.tsx";

it("labels the plot and links points to the underlying records", () => {
  render(
    <NutritionPlot
      title="Macro triangle"
      shape="triangle"
      labels={["Carbs", "Fat", "Protein"]}
      points={[
        { id: 1, title: "Lentils", href: "/ingredients/1", x: 0.4, y: 0.55 },
      ]}
    />,
  );
  expect(screen.getByRole("region", { name: "Macro triangle" })).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Lentils" }).getAttribute("href"),
  ).toBe("/ingredients/1");
});
