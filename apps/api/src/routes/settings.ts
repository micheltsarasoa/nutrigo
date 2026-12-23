import { NutritionSources, SettingsInput } from "@nutrigo/shared";
import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { settings } from "../db/schema.ts";
import { parseBody } from "./http.ts";
import { backupsOf } from "../db/backup.ts";
import { existsSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const changedAt = (file: string) => statSync(file).mtime.toISOString();

// SPEC-008 §5 (S1: locale only).
export function settingsRoutes(db: Db, version: string, webRoot?: string) {
  const normalize = (row: typeof settings.$inferSelect | undefined) => ({
    ciqual: row?.sourceCiqual === 1,
    off: row?.sourceOff === 1,
  });
  return new Hono()
    .get("/diagnostics", (c) => {
      const path = db.$client.name;
      const [size] = db.all<{ bytes: number }>(
        sql`select page_count * page_size as bytes from pragma_page_count, pragma_page_size`,
      );
      const index = webRoot && join(webRoot, "index.html");
      return c.json({
        version,
        builtAt: index && existsSync(index) ? changedAt(index) : null,
        database: {
          file: `${basename(dirname(path))}/${basename(path)}`,
          bytes: size!.bytes,
        },
        backups: backupsOf(path).map((file) => ({
          date: basename(file, ".db"),
          savedAt: changedAt(file),
          bytes: statSync(file).size,
        })),
      });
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
