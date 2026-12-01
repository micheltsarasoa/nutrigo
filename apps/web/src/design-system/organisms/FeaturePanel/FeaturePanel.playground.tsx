import { Button } from "../../atoms/Button/index.ts";
import { FeaturePanel } from "./FeaturePanel.tsx";

export default {
  title: "FeaturePanel",
  level: "organism" as const,
  states: {
    "weekly summary": (
      <FeaturePanel
        label="This week"
        title="Planning the week"
        metrics={[
          { label: "Planned", value: "1,950 kcal" },
          { label: "Meals", value: 21 },
        ]}
        footer={<Button>Build grocery list</Button>}
      />
    ),
    "waiting for data": (
      <FeaturePanel label="Your pantry" title="Your ingredients">
        <p>Add an ingredient to get started.</p>
      </FeaturePanel>
    ),
  },
};
