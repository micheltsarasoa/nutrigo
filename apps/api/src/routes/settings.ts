import { NutritionSources, SettingsInput } from "@nutrigo/shared";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { settings } from "../db/schema.ts";
import { parseBody } from "./http.ts";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";

// SPEC-008 §5 (S1: locale only).
export function settingsRoutes(db: Db, version: string) {
  const normalize = (row: typeof settings.$inferSelect | undefined) => ({
    ciqual: row?.sourceCiqual === 1,
    off: row?.sourceOff === 1,
  });
  return new Hono()
    .get("/diagnostics", (c) => {
      let backups: string[] = [];
      try {
        backups = readdirSync(join(dirname(db.$client.name), "backups"), {
          withFileTypes: true,
        })
          .filter(
            (entry) =>
              entry.isFile() && /^\d{4}-\d{2}-\d{2}\.db$/.test(entry.name),
          )
          .map((entry) => entry.name.slice(0, -3))
          .sort()
          .reverse();
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
      return c.json({ version, database: "SQLite", backups });
    })
    .get("/", (c) => {
      const row = db
        .select({ locale: settings.locale })
        .from(settings)
        .where(eq(settings.id, 1))
        .get();
      return c.json(row);
    })
    .put("/", async (c) => {
      const body = await parseBody(c, SettingsInput);
      if ("error" in body) return body.error;
      const row = db
        .update(settings)
        .set({ locale: body.data.locale })
        .where(eq(settings.id, 1))
        .returning({ locale: settings.locale })
        .get();
      return c.json(row);
    })
    .get("/nutrition-sources", (c) =>
      c.json(
        normalize(db.select().from(settings).where(eq(settings.id, 1)).get()),
      ),
    )
    .put("/nutrition-sources", async (c) => {
      const body = await parseBody(c, NutritionSources);
      if ("error" in body) return body.error;
      const row = db
        .update(settings)
        .set({
          sourceCiqual: Number(body.data.ciqual),
          sourceOff: Number(body.data.off),
        })
        .where(eq(settings.id, 1))
        .returning()
        .get();
      return c.json(normalize(row));
    });
}
