import type { Macros } from "@nutrigo/shared";
import { percent } from "../shared/day.ts";
import { MACROS } from "../shared/SplitBar.tsx";
import { isComplete, isSame, KEYS, NAMES, type Values } from "./draft.ts";

/** Within 10% is on target. */
export const statusOf = (kcal: number, target: number) =>
  kcal > target * 1.1 ? "over" : kcal < target * 0.9 ? "under" : "ok";

/** How the days of a week fit the targets. Null without complete targets. */
export function statsOf(days: Macros[], targets: Values) {
  if (!isComplete(targets)) return null;
  const count = (status: ReturnType<typeof statusOf>) =>
    days.filter((day) => statusOf(day.kcal, targets.kcal) === status).length;
  return {
    ok: count("ok"),
    over: count("over"),
    under: count("under"),
    /** The average day, as a share of each target. */
    coverage: Object.fromEntries(
      KEYS.map((key) => [key, averageOf(days, key) / targets[key]]),
    ) as Values,
  };
}

export const averageOf = (days: Macros[], key: keyof Values) =>
  days.reduce((sum, day) => sum + day[key], 0) / days.length;

/** The colour of a share in the table: a class name. */
export function coverageLevel(share: number) {
  if (!Number.isFinite(share)) return "";
  if (share >= 1.25) return "hi2";
  if (share > 1.1) return "hi";
  if (share >= 0.9) return "ok";
  return share >= 0.75 ? "lo" : "lo2";
}

/** The sentence beside the chart, with **bold** parts. */
export function impactText(
  days: Macros[],
  draft: Values,
  saved: Values,
  /** What the draft is called: "draft" or "preview". */
  name: string,
  week: number,
  number: (n: number) => string,
) {
  const next = statsOf(days, draft);
  const before = statsOf(days, saved);
  const stats = next ?? before;
  if (!stats) return "";
  const targets = next ? draft : saved;
  const distance = (key: keyof Values) => {
    const share = stats.coverage[key];
    return Number.isFinite(share) ? Math.abs(share - 1) : 0; // a target of 0 g
  };
  const worst = MACROS.map(({ key }) => key).reduce((a, b) =>
    distance(b) > distance(a) ? b : a,
  );
  const gap = `${NAMES[worst].toLowerCase()} lands at **${percent(stats.coverage[worst], 1)}** of ${number(Math.round(targets[worst]))} g on an average day`;
  if (!next || !before || isSame(draft, saved))
    return `Week ${week} lands on target **${stats.ok} of 7 days**. The biggest gap: ${gap}.`;
  if (next.ok > before.ok)
    return `With the ${name}, **${next.ok} of 7 days** land on target (was ${before.ok}). Still, ${gap}.`;
  if (next.ok < before.ok)
    return `The ${name} fits this week less: **${next.ok} of 7 days** on target (was ${before.ok}). Also, ${gap}.`;
  return `Same fit as the saved targets: **${next.ok} of 7 days** on target. The difference is in the macros: ${gap}.`;
}
