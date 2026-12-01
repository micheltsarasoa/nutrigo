import { useState } from "react";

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

export function useTheme() {
  const [theme, setTheme] = useState(storedTheme);
  return {
    theme,
    setTheme: (value: Theme) => {
      document.documentElement.dataset.theme = value;
      try {
        localStorage.setItem(key, value);
      } catch {
        /* Applies for this visit. */
      }
      setTheme(value);
    },
  };
}
