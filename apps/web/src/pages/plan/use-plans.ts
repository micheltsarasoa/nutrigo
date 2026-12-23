import { Plan } from "@nutrigo/shared";
import { useEffect, useState } from "react";

async function read(isoWeek: string, signal: AbortSignal) {
  const res = await fetch(`/api/plans/${isoWeek}`, { signal });
  if (!res.ok) throw new Error();
  return Plan.parse(await res.json());
}

/** The plans of these weeks. A week read before stays shown while it is read again. */
export function usePlans(isoWeeks: string[]) {
  const [plans, setPlans] = useState<ReadonlyMap<string, Plan>>(new Map());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const weeks = isoWeeks.join();
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    Promise.all(weeks.split(",").map((week) => read(week, controller.signal)))
      .then((read) =>
        setPlans(
          (old) =>
            new Map([...old, ...read.map((p) => [p.isoWeek, p] as const)]),
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [weeks, attempt]);
  return { plans, failed, reload: () => setAttempt((n) => n + 1) };
}
