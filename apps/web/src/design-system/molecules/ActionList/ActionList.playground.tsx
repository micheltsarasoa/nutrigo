import type { Demo } from "../../../playground/types.ts";
import { ActionList } from "./ActionList.tsx";

export default {
  title: "ActionList",
  level: "molecule",
  states: {
    results: (
      <ActionList
        items={[
          {
            id: "1",
            label: "Oats",
            detail: "Ciqual · 370 kcal per 100 g",
            run: () => {},
          },
          { id: "2", label: "Open planning", run: () => {} },
        ]}
      />
    ),
  },
} satisfies Demo;
