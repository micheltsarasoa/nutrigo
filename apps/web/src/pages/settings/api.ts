import { IsoDate, NutritionSources, Targets } from "@nutrigo/shared";
import { z } from "zod";

/** Wrapped: `null` alone would look like "still loading". */
export const SavedTargets = Targets.nullable().transform((targets) => ({
  targets,
}));

export const Versions = z.array(
  Targets.extend({ id: z.number(), savedAt: z.string() }),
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

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(String(response.status));
  return Targets.parse(await response.json());
}
export const saveTargets = (targets: Targets) =>
  send("PUT", "/api/targets", targets);
export const restoreVersion = (id: number) =>
  send("POST", `/api/targets/history/${id}/restore`);
