import { useEffect } from "react";

const shown = (button: HTMLButtonElement | HTMLInputElement) =>
  !button.disabled &&
  button.getAttribute("aria-disabled") !== "true" &&
  button.getClientRects().length > 0;

const FIELDS =
  "input:not([type=checkbox]), textarea, select, [contenteditable=true]";

/**
 * Pressing a key clicks the page's button or switch that declares it in aria-keyshortcuts,
 * or goes to the field that does.
 * Ctrl K (or Cmd K) and / open the command palette, unless the page has its own field for /.
 * With a dialog open, only its own buttons count, and with two of them none.
 */
export function useShortcuts(openPalette: () => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.repeat) return;
      const dialogs = document.querySelectorAll("dialog[open]");
      if (dialogs.length > 1) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[role=menu]")) return; // the menu has its own keys

      const key = event.key.toLowerCase();
      const command = event.metaKey || event.ctrlKey;
      if (!command && target?.closest(FIELDS)) return;

      if (!dialogs.length && (command ? key === "k" : key === "/")) {
        event.preventDefault();
        const field =
          !command &&
          document.querySelector<HTMLInputElement>(
            'main input[aria-keyshortcuts="/"]',
          );
        if (field) {
          field.focus();
          field.select();
        } else openPalette();
        return;
      }

      const shortcut = `${event.metaKey ? "meta+" : ""}${event.ctrlKey ? "control+" : ""}${key}`;
      const root = dialogs[0] ?? document.querySelector("main");
      const buttons =
        root?.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
          "button[aria-keyshortcuts], input[aria-keyshortcuts]",
        ) ?? [];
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
        if (button.matches(FIELDS)) {
          button.focus();
          (button as HTMLInputElement).select();
        } else button.click();
      }
    }
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  });
}
