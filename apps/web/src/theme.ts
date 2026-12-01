import { useSyncExternalStore } from "react";

const key = "nutrigo.theme";
export type Theme = "auto" | "light" | "dark";

function storedTheme(): Theme {
  try {
    const value = localStorage.getItem(key);
    if (value === "light" || value === "dark") return value;
  } catch {
    // Theme changes still apply when storage is disabled.
  }
  return "auto";
}

export function initializeTheme() {
  document.documentElement.dataset.theme = storedTheme();
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function appliedTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" || value === "auto"
    ? value
    : storedTheme();
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, appliedTheme);
  return {
    theme,
    setTheme: (value: Theme) => {
      document.documentElement.dataset.theme = value;
      try {
        localStorage.setItem(key, value);
      } catch {
        /* Applies for this visit. */
      }
      for (const listener of listeners) listener();
    },
  };
}
