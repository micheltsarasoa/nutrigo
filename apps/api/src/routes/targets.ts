import { TargetsInput } from "@nutrigo/shared";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { targets, targetVersion } from "../db/schema.ts";
import { parseBody } from "./http.ts";

/** Null without kcal: the targets were cleared. */
const asTargets = ({
  kcal,
  carbsG,
  proteinG,
  fatG,
}: Pick<
  typeof targetVersion.$inferSelect,
  "kcal" | "carbsG" | "proteinG" | "fatG"
>) =>
  kcal === null ? null : { kcal, carbs: carbsG, protein: proteinG, fat: fatG };

// SPEC-004 §5. One row (id 1); GET answers 200 null until it is saved (AC-6).
export function targetsRoutes(db: Db, now: () => Date) {
  const read = () => {
    const r = db.select().from(targets).where(eq(targets.id, 1)).get();
    return r ? asTargets(r) : null;
  };
  const savedAt = () => now().toISOString();
  return new Hono()
    .get("/", (c) => c.json(read()))
    .get("/history", (c) =>
      c.json(
        db
          .select()
          .from(targetVersion)
          .orderBy(desc(targetVersion.id))
          .all()
          .map((row) => ({
            id: row.id,
            savedAt: row.savedAt,
            note: row.note,
            targets: asTargets(row),
          })),
      ),
    )
    .put("/", async (c) => {
      const body = await parseBody(c, TargetsInput);
      if ("error" in body) return body.error;
      const { kcal, carbs, protein, fat, note } = body.data;
      const row = {
        kcal,
        carbsG: carbs ?? null,
        proteinG: protein ?? null,
        fatG: fat ?? null,
      };
      db.transaction((tx) => {
        tx.insert(targets)
          .values({ id: 1, ...row })
          .onConflictDoUpdate({ target: targets.id, set: row })
          .run();
        tx.insert(targetVersion)
          .values({ ...row, note, savedAt: savedAt() })
          .run();
      });
      return c.json(asTargets(row));
    })
    .delete("/", (c) => {
      db.transaction((tx) => {
        if (tx.delete(targets).run().changes)
          tx.insert(targetVersion)
            .values({ note: "Targets cleared", savedAt: savedAt() })
            .run();
      });
      return c.json(null);
    });
}
