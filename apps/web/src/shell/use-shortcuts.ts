import { useEffect } from "react";

const shown = (button: HTMLButtonElement) =>
  !button.disabled &&
  button.getAttribute("aria-disabled") !== "true" &&
  button.getClientRects().length > 0;

/**
 * Pressing a key clicks the page's button that declares it in aria-keyshortcuts.
 * Ctrl K (or Cmd K) and / open the command palette.
 */
export function useShortcuts(openPalette: () => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.repeat) return;
      if (document.querySelector("dialog[open]")) return;

      const key = event.key.toLowerCase();
      const command = event.metaKey || event.ctrlKey;
      const typing =
        event.target instanceof Element &&
        event.target.closest(
          "input, textarea, select, [contenteditable=true]",
        ) !== null;
      if (typing && !command) return;

      if (command ? key === "k" : key === "/") {
        event.preventDefault();
        openPalette();
        return;
      }

      const shortcut = `${event.metaKey ? "meta+" : ""}${event.ctrlKey ? "control+" : ""}${key}`;
      const buttons = document.querySelectorAll<HTMLButtonElement>(
        "main button[aria-keyshortcuts]",
      );
      const button = [...buttons].find(
        (b) =>
          shown(b) &&
          b
            .getAttribute("aria-keyshortcuts")!
            .toLowerCase()
            .split(" ")
            .includes(shortcut),
      );
      if (button) {
        event.preventDefault();
        button.click();
      }
    }
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  });
}
