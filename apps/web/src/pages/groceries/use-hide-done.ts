import { useState } from "react";

const KEY = "nutrigo-groceries-hide";

/** "Hide purchased", remembered in this browser. */
export function useHideDone() {
  const [hideDone, setHideDone] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "true";
    } catch {
      return false; // storage is blocked
    }
  });
  function save(hide: boolean) {
    setHideDone(hide);
    try {
      localStorage.setItem(KEY, String(hide));
    } catch {
      // It lasts until the page is closed.
    }
  }
  return [hideDone, save] as const;
}
