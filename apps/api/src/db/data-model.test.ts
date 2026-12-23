import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { withDiagrams } from "./data-model.ts";

it("docs/architecture/data-model.md matches schema.ts (npm run docs:data-model)", () => {
  const doc = readFileSync(
    new URL("../../../../docs/architecture/data-model.md", import.meta.url),
    "utf8",
  );
  expect(doc.match(/er:\w+/g)).toHaveLength(5);
  expect(withDiagrams(doc)).toBe(doc);
});
