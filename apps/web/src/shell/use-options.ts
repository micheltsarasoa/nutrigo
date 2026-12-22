import { type KeyboardEvent, useId, useState } from "react";

/**
 * A list of options driven from its search field: ↑ and ↓ move, Enter picks, and the focus
 * stays in the field. Spread `input`, `list` and `option(i)` on the elements.
 */
export function useOptions(count: number, onPick: (index: number) => void) {
  const id = useId();
  const [index, setActive] = useState(0);
  const active = Math.min(index, count - 1);
  const optionId = (i: number) => `${id}-${i}`;

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step && event.key !== "Enter") return;
    event.preventDefault();
    if (!count) return;
    if (!step) return onPick(active);
    const next = Math.max(0, Math.min(active + step, count - 1));
    setActive(next);
    document
      .getElementById(optionId(next))
      ?.scrollIntoView({ block: "nearest" });
  }
  return {
    active,
    /** Back to the first option, when the search changes. */
    reset: () => setActive(0),
    input: {
      role: "combobox",
      type: "text",
      autoComplete: "off",
      spellCheck: false,
      "aria-expanded": true,
      "aria-autocomplete": "list",
      "aria-controls": id,
      "aria-activedescendant": count ? optionId(active) : undefined,
      onKeyDown,
    } as const,
    list: { id, role: "listbox" } as const,
    option: (i: number) =>
      ({
        id: optionId(i),
        role: "option",
        onMouseMove: () => setActive(i),
        onClick: () => onPick(i),
      }) as const,
  };
}
