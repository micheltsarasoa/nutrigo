// The built app on the prototype's data and clock, in a temporary folder: nothing touches data/nutrigo.db.
import {
  mkdirSync,
  rmSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "../src/app.ts";
import { openDb } from "../src/db/client.ts";
import { DEMO_NOW, seedDemo } from "../src/db/demo.ts";
import { parseEnv } from "../src/env.ts";

const { PORT } = parseEnv(process.env);
const root = join(tmpdir(), `nutrigo-demo-${PORT}`);
rmSync(root, { recursive: true, force: true });
const db = openDb(join(root, "data/nutrigo.db"));
seedDemo(db);

// The prototype's 30 backups, one each night at 03:00: empty files of the right size.
const backups = join(root, "data/backups");
mkdirSync(backups);
for (let ago = 0; ago < 30; ago++) {
  const night = new Date(DEMO_NOW);
  night.setDate(night.getDate() - ago);
  night.setHours(3, 0);
  const file = join(backups, `${night.toLocaleDateString("en-CA")}.db`);
  writeFileSync(file, "");
  truncateSync(file, 1.9e6);
  utimesSync(file, night, night);
}

const app = createApp({
  db,
  version: "demo",
  webRoot: fileURLToPath(new URL("../../web/dist", import.meta.url)),
  now: () => DEMO_NOW,
});
serve({ fetch: app.fetch, port: PORT }, () =>
  console.log(`demo on http://localhost:${PORT}/plan/2026-W43`),
);
