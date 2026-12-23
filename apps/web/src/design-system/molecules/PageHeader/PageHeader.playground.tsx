import { Button } from "../../atoms/Button/index.ts";
import { PageHeader } from "./PageHeader.tsx";

export default {
  title: "PageHeader",
  level: "molecule" as const,
  states: {
    "title and actions": (
      <PageHeader title="Meal plan" subtitle="Week 43 · 19–25 Oct 2026">
        <Button icon="add">Add meal</Button>
      </PageHeader>
    ),
    "long title": <PageHeader title="Targets & settings for the whole week" />,
  },
};
