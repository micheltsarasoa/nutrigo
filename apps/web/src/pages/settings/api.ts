import {
  IsoDate,
  type Locale,
  NutritionSources,
  TargetVersion,
  Targets,
} from "@nutrigo/shared";
import { z } from "zod";

/** Wrapped: `null` alone would look like "still loading". */
export const SavedTargets = Targets.nullable().transform((targets) => ({
  targets,
}));

export const Versions = z.array(TargetVersion.extend({ id: z.number() }));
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

/** Everything the Settings window changes. */
export type Preferences = NutritionSources & { locale: Locale };

export const sourcesText = ({ ciqual, off }: NutritionSources) =>
  ciqual && off
    ? "CIQUAL + Open Food Facts"
    : ciqual
      ? "CIQUAL only"
      : off
        ? "Open Food Facts only"
        : "By hand only";

async function call(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}
async function send(method: string, body?: unknown) {
  const response = await call(method, "/api/targets", body);
  return Targets.nullable().parse(await response.json());
}
/** `note`: where they come from, for the history. */
export const saveTargets = (targets: Targets, note?: string) =>
  send("PUT", { ...targets, note });
export const clearTargets = () => send("DELETE");

export const deleteVersion = ({ id }: Version) =>
  call("DELETE", `/api/targets/history/${id}`);
export const putVersionBack = ({ id, ...version }: Version) =>
  call("PUT", `/api/targets/history/${id}`, version);

/** Sends only what changed. */
export async function savePreferences(next: Preferences, before: Preferences) {
  const { locale, ...sources } = next;
  if (sources.ciqual !== before.ciqual || sources.off !== before.off)
    await call("PUT", "/api/settings/nutrition-sources", sources);
  if (locale !== before.locale) await call("PUT", "/api/settings", { locale });
}
