// The built app on the prototype's data and clock, in memory: nothing touches data/nutrigo.db.
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "../src/app.ts";
import { openDb } from "../src/db/client.ts";
import { DEMO_NOW, seedDemo } from "../src/db/demo.ts";
import { parseEnv } from "../src/env.ts";

const db = openDb(":memory:");
seedDemo(db);
const app = createApp({
  db,
  version: "demo",
  webRoot: fileURLToPath(new URL("../../web/dist", import.meta.url)),
  now: () => DEMO_NOW,
});
const { PORT } = parseEnv(process.env);
serve({ fetch: app.fetch, port: PORT }, () =>
  console.log(`demo on http://localhost:${PORT}/plan/2026-W43`),
);
