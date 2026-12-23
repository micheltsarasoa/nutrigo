import { useState } from "react";

/** A choice remembered in this browser, as text. */
export function useStored(key: string, initial: string) {
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(key) ?? initial;
    } catch {
      return initial; // storage is blocked
    }
  });
  function save(next: string) {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // It lasts until the page is closed.
    }
  }
  return [value, save] as const;
}
