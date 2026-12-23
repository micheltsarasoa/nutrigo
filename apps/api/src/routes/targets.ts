import {
  apiError,
  type Targets,
  TargetVersion,
  TargetsInput,
} from "@nutrigo/shared";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { targets, targetVersion } from "../db/schema.ts";
import { idParam, notFound, parseBody } from "./http.ts";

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

const columnsOf = ({ kcal, carbs, protein, fat }: Targets) => ({
  kcal,
  carbsG: carbs ?? null,
  proteinG: protein ?? null,
  fatG: fat ?? null,
});

// SPEC-004 §5. One row (id 1); GET answers 200 null until it is saved (AC-6).
export function targetsRoutes(db: Db, now: () => Date) {
  const read = () => {
    const r = db.select().from(targets).where(eq(targets.id, 1)).get();
    return r ? asTargets(r) : null;
  };
  const savedAt = () => now().toISOString();
  return (
    new Hono()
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
      .delete("/history/:id", (c) => {
        const id = idParam(c);
        const [latest] = db
          .select({ id: targetVersion.id })
          .from(targetVersion)
          .orderBy(desc(targetVersion.id))
          .limit(1)
          .all();
        if (id && id === latest?.id)
          return c.json(apiError("CONFLICT", "This version is in use"), 409);
        const { changes } = db
          .delete(targetVersion)
          .where(eq(targetVersion.id, id ?? 0))
          .run();
        return changes ? c.body(null, 204) : notFound(c, "Target version");
      })
      // Undo of a deletion. The latest version can't be deleted, so its id was not given again.
      .put("/history/:id", async (c) => {
        const id = idParam(c);
        if (!id) return notFound(c, "Target version");
        const body = await parseBody(c, TargetVersion);
        if ("error" in body) return body.error;
        const { savedAt, note, targets } = body.data;
        db.insert(targetVersion)
          .values({ id, savedAt, note, ...(targets && columnsOf(targets)) })
          .onConflictDoNothing()
          .run();
        return c.body(null, 204);
      })
      .put("/", async (c) => {
        const body = await parseBody(c, TargetsInput);
        if ("error" in body) return body.error;
        const { note } = body.data;
        const row = columnsOf(body.data);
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
      })
  );
}
