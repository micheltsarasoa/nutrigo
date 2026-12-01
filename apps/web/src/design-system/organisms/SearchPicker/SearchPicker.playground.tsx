import { useState } from "react";
import type { Demo } from "../../../playground/types.ts";
import { Button } from "../../atoms/Button/index.ts";
import { SearchPicker } from "./SearchPicker.tsx";

function Example({ status }: { status?: string }) {
  const [shown, show] = useState(false);
  const [query, setQuery] = useState("");
  return (
    <>
      <Button onClick={() => show(true)}>Open picker</Button>
      {shown && (
        <SearchPicker
          title="Search"
          query={query}
          onQuery={setQuery}
          onClose={() => show(false)}
          status={status}
          items={
            status
              ? []
              : [
                  {
                    id: "oats",
                    label: "Oats",
                    detail: "Ciqual",
                    run: () => show(false),
                  },
                ]
          }
        />
      )}
    </>
  );
}

export default {
  title: "SearchPicker",
  level: "organism",
  states: {
    results: <Example />,
    empty: <Example status="No results." />,
    error: <Example status="Open Food Facts is unavailable." />,
  },
} satisfies Demo;
