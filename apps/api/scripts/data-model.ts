import { readFileSync, writeFileSync } from "node:fs";
import { withDiagrams } from "../src/db/data-model.ts";

const doc = new URL(
  "../../../docs/architecture/data-model.md",
  import.meta.url,
);
writeFileSync(doc, withDiagrams(readFileSync(doc, "utf8")));
