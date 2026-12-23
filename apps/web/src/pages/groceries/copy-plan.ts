import {
  type Plan,
  type PlanChange,
  PlanChanged,
  weekDays,
} from "@nutrigo/shared";
import { addDays } from "../shared/dates.ts";
import { copyOf } from "../plan/changes.ts";

async function change(body: PlanChange) {
  const res = await fetch("/api/plans/changes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error();
  return PlanChanged.parse(await res.json()).added;
}

/** Copies a week's planned meals into another week. Gives the new entries. */
export async function copyPlan(from: string, to: string) {
  const res = await fetch(`/api/plans/${from}`);
  if (!res.ok) throw new Error();
  const { days } = (await res.json()) as Plan;
  const target = weekDays(to);
  const clock = {
    today: new Date().toLocaleDateString("en-CA"),
    now: new Date().toISOString(),
  };
  const first = weekDays(from)[0]!;
  const put = days
    .flatMap((day) => Object.values(day.slots).flat())
    .map((entry) => {
      const day = (Date.parse(entry.date) - Date.parse(first)) / 86_400_000;
      const date = addDays(target[0]!, day);
      return copyOf(entry, { date, slot: entry.slot }, clock);
    });
  return change({ put, remove: [] });
}

export const removeMeals = (ids: number[]) => change({ put: [], remove: ids });
