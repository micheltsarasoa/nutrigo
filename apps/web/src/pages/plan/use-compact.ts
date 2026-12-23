import { useState } from "react";

const KEY = "nutrigo-plan-compact";

/** The board with small cards, remembered in this browser. */
export function useCompact() {
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "true";
    } catch {
      return false; // storage is blocked
    }
  });
  function toggle() {
    setCompact(!compact);
    try {
      localStorage.setItem(KEY, String(!compact));
    } catch {
      // It lasts until the page is closed.
    }
  }
  return [compact, toggle] as const;
}
