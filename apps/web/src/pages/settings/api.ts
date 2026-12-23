import { IsoDate, NutritionSources, Targets } from "@nutrigo/shared";
import { z } from "zod";

/** Wrapped: `null` alone would look like "still loading". */
export const SavedTargets = Targets.nullable().transform((targets) => ({
  targets,
}));

export const Versions = z.array(
  z.object({
    id: z.number(),
    savedAt: z.string(),
    note: z.string().nullable(),
    /** Null: the targets were cleared. */
    targets: Targets.nullable(),
  }),
);
export type Version = z.infer<typeof Versions>[number];

const Nutrition = z.object({
  kcal: z.number(),
  carbs: z.number(),
  protein: z.number(),
  fat: z.number(),
});
export const Week = z.object({
  days: z.array(
    z.object({
      date: IsoDate,
      planned: Nutrition,
      eaten: Nutrition,
      isPast: z.boolean(),
    }),
  ),
});
export type WeekDays = z.infer<typeof Week>["days"];
export const Sources = NutritionSources;

export const Diagnostics = z.object({
  version: z.string(),
  builtAt: z.string().nullable(),
  database: z.object({ file: z.string(), bytes: z.number() }),
  /** The latest first. */
  backups: z.array(
    z.object({ date: IsoDate, savedAt: z.string(), bytes: z.number() }),
  ),
});
export type Diagnostics = z.infer<typeof Diagnostics>;

async function send(method: string, body?: unknown) {
  const response = await fetch("/api/targets", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(String(response.status));
  return Targets.nullable().parse(await response.json());
}
/** `note`: where they come from, for the history. */
export const saveTargets = (targets: Targets, note?: string) =>
  send("PUT", { ...targets, note });
export const clearTargets = () => send("DELETE");
