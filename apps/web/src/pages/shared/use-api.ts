import { useEffect, useState } from "react";
import type { z } from "zod";

/** Reads `url`; null waits. `data` is null while loading and when another URL is asked. */
export function useApi<T>(url: string | null, schema: z.ZodType<T>) {
  const [answer, setAnswer] = useState<{ url: string; data: T } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    setFailed(false);
    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setAnswer({ url, data: schema.parse(await res.json()) });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAnswer(null);
        setFailed(true);
      });
    return () => controller.abort();
  }, [url, schema, attempt]);
  return {
    data: answer?.url === url ? answer.data : null,
    failed,
    reload: () => setAttempt((n) => n + 1),
  };
}
