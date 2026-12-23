import { useState } from "react";

const KEY = "nutrigo.recipes.view";

/** Grid or list, remembered in this browser. */
export function useView() {
  const [isList, setList] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "list";
    } catch {
      return false; // storage is blocked
    }
  });
  function save(list: boolean) {
    setList(list);
    try {
      localStorage.setItem(KEY, list ? "list" : "grid");
    } catch {
      // It lasts until the page is closed.
    }
  }
  return [isList, save] as const;
}
