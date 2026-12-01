import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { openDb, type Db } from "./db/client.ts";

const fixtures = new Map<string, Db>();
afterAll(() => {
  for (const [directory, db] of fixtures) {
    if (db.$client.open) db.$client.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

// A fresh SQLite file with every migration applied (testing strategy §2).
export function freshDb() {
  const directory = mkdtempSync(join(tmpdir(), "nutrigo-"));
  const db = openDb(join(directory, "test.db"));
  fixtures.set(directory, db);
  return db;
}
