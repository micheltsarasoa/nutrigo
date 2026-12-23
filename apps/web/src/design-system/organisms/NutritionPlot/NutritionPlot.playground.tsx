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
        labels={["Calories (kcal)", "Protein (g)"]}
        axes={{ xMax: 1000, yMax: 80, zone: RECIPE_SWEET_SPOT }}
        meals={[
          { label: "Breakfast", tone: "yellow" },
          { label: "Lunch", tone: "green" },
          { label: "Dinner", tone: "orange" },
          { label: "Snack", tone: "grey" },
        ]}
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
import { RECIPE_SWEET_SPOT } from "@nutrigo/shared";
