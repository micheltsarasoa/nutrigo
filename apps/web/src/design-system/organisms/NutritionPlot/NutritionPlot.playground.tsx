import type { Demo } from "../../../playground/types.ts";
import { NutritionPlot } from "./NutritionPlot.tsx";

const points = [
  { id: 1, title: "Lentils", href: "/ingredients/1", x: 0.4, y: 0.55 },
];
export default {
  title: "NutritionPlot",
  level: "organism",
  states: {
    triangle: (
      <NutritionPlot
        title="Macro triangle"
        shape="triangle"
        labels={["Carbs", "Protein", "Fat"]}
        points={points}
      />
    ),
    scatter: (
      <NutritionPlot
        title="Recipes"
        shape="scatter"
        labels={["Calories", "Protein"]}
        points={points}
      />
    ),
    empty: (
      <NutritionPlot
        title="Macros"
        shape="triangle"
        labels={["Carbs", "Protein", "Fat"]}
        points={[]}
      />
    ),
  },
} satisfies Demo;
