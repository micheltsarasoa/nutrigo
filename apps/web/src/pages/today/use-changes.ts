import type { MealEntry } from "@nutrigo/shared";
import { isoWeekOf } from "@nutrigo/shared";
import { useRef, useState } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import type { Toast } from "./Toasts.tsx";

/** One request on the week's plan. `id` is the entry it changes; none adds food. */
export type Change = {
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  id?: number;
  /** After `/api/plans/:week/entries/:id`, or after `/api/plans/:week` without id. */
  path?: string;
  body?: object;
};

type Day = { date: string; entries: MealEntry[] };

/** Saves changes to a day. Each success shows a message whose Undo puts the day back. */
export function useChanges(
  { date, entries }: Day,
  afterSave: (date: string) => void,
) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextToast = useRef(0);
  // What the last change touched, for the animations.
  const [last, setLast] = useState<{
    date: string;
    before: number[];
    changes: Change[];
  } | null>(null);

  const say = (text: string, icon: IconName, undo?: () => void) =>
    setToasts((all) => [
      ...all.slice(-2),
      { id: nextToast.current++, text, icon, undo },
    ]);

  /** Sends the changes one after the other. */
  async function send(day: string, changes: Change[]) {
    setSaving(true);
    setProblem(null);
    try {
      for (const { method, id, path = "", body } of changes) {
        const entry = id === undefined ? "" : `/entries/${id}`;
        const res = await fetch(`/api/plans/${isoWeekOf(day)}${entry}${path}`, {
          method,
          headers: { "content-type": "application/json" },
          body: body && JSON.stringify(body),
        });
        if (!res.ok) throw new Error();
      }
      return true;
    } catch {
      setProblem(
        "Couldn’t save the change. Check the connection and try again.",
      );
      return false;
    } finally {
      setSaving(false);
      afterSave(day);
    }
  }

  async function save(text: string, icon: IconName, ...changes: Change[]) {
    const saved = await send(date, changes);
    if (!saved) return false;
    setLast({ date, before: entries.map((e) => e.id), changes });
    say(text, icon, async () => {
      const path = `/days/${date}`;
      setLast(null);
      if (await send(date, [{ method: "PUT", path, body: entries }]))
        say("Undone", "undo");
    });
    return true;
  }

  /** How the last change touched an entry, to animate its row. */
  function touched(id: number): "new" | "eaten" | null {
    if (last?.date !== date) return null;
    if (!last.before.includes(id)) return "new";
    const change = last.changes.find((c) => c.id === id);
    if (change?.method === "PATCH") return "new";
    return change?.method === "POST" ? "eaten" : null;
  }

  return {
    saving,
    problem,
    clearProblem: () => setProblem(null),
    save,
    say,
    touched,
    toasts,
    closeToast: (id: number) =>
      setToasts((all) => all.filter((toast) => toast.id !== id)),
  };
}
