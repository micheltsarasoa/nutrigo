import { Targets } from "@nutrigo/shared";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Db } from "../db/client.ts";
import { targets, targetVersion } from "../db/schema.ts";
import { idParam, notFound, parseBody } from "./http.ts";

type Values = Pick<
  typeof targets.$inferSelect,
  "kcal" | "carbsG" | "proteinG" | "fatG"
>;
const asTargets = ({ kcal, carbsG, proteinG, fatG }: Values) => ({
  kcal,
  carbs: carbsG,
  protein: proteinG,
  fat: fatG,
});

// SPEC-004 §5. One row (id 1); GET answers 200 null until it is saved (AC-6).
export function targetsRoutes(db: Db) {
  const read = () => {
    const r = db.select().from(targets).where(eq(targets.id, 1)).get();
    return r ? asTargets(r) : null;
  };
  const save = (row: Values) =>
    db.transaction((tx) => {
      tx.insert(targets)
        .values({ id: 1, ...row })
        .onConflictDoUpdate({ target: targets.id, set: row })
        .run();
      tx.insert(targetVersion)
        .values({ ...row, savedAt: new Date().toISOString() })
        .run();
      return asTargets(row);
    });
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
            ...asTargets(row),
          })),
      ),
    )
    .post("/history/:id/restore", (c) => {
      const id = idParam(c);
      const found =
        id &&
        db.select().from(targetVersion).where(eq(targetVersion.id, id)).get();
      if (!found) return notFound(c, "Target version");
      const { kcal, carbsG, proteinG, fatG } = found;
      return c.json(save({ kcal, carbsG, proteinG, fatG }));
    })
    .put("/", async (c) => {
      const body = await parseBody(c, Targets);
      if ("error" in body) return body.error;
      const { kcal, carbs = null, protein = null, fat = null } = body.data;
      return c.json(
        save({ kcal, carbsG: carbs, proteinG: protein, fatG: fat }),
      );
    });
}
