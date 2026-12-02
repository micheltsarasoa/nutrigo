import type { GroceryScope } from "@nutrigo/shared";
import { useEffect, useState } from "react";
import type { ListPreview } from "../design-system/organisms/GroceryPreview/index.ts";

export function useGroceryPreview(
  isoWeek: string | undefined,
  shown: boolean,
  scope?: GroceryScope,
  revision?: number,
) {
  const [preview, setPreview] = useState<ListPreview>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!shown || !isoWeek) return;
    const controller = new AbortController();
    setPreview(undefined);
    setError(undefined);
    fetch(
      `/api/shopping-lists/${isoWeek}/preview${scope ? `?scope=${scope}` : ""}`,
      { signal: controller.signal },
    )
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = (await res.json()) as ListPreview;
        if (!controller.signal.aborted) setPreview(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Couldn’t preview these groceries.");
      });
    return () => controller.abort();
  }, [isoWeek, shown, scope, revision]);
  return { preview, error };
}
