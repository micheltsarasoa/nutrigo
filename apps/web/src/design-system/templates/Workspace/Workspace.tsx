import { useEffect, useState, type ComponentProps } from "react";
import { AppShell } from "../../organisms/AppShell/index.ts";
import type { ListAction } from "../../molecules/ActionList/index.ts";
import { SearchPicker } from "../../organisms/SearchPicker/index.ts";

type Props = Omit<ComponentProps<typeof AppShell>, "onCommands"> & {
  commands: readonly ListAction[];
};

export function Workspace({ commands, ...shell }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  function show() {
    setQuery("");
    setOpen(true);
  }

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      const name = event.key.toLowerCase();
      const target = event.target instanceof Element ? event.target : null;
      const editing = target?.closest(
        "input, textarea, select, [contenteditable=true]",
      );
      if (
        ((event.metaKey || event.ctrlKey) && name === "k") ||
        (!editing && target?.closest("main") && name === "/")
      ) {
        event.preventDefault();
        show();
        return;
      }
      if (
        event.altKey ||
        event.repeat ||
        (!event.metaKey &&
          !event.ctrlKey &&
          (editing || !target?.closest("main")))
      )
        return;
      const shortcut = `${event.metaKey ? "meta+" : ""}${event.ctrlKey ? "control+" : ""}${name}`;
      const command = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          "main button[aria-keyshortcuts]",
        ),
      ).find(
        (button) =>
          !button.disabled &&
          button.getAttribute("aria-disabled") !== "true" &&
          button.getClientRects().length > 0 &&
          button
            .getAttribute("aria-keyshortcuts")
            ?.toLowerCase()
            .split(" ")
            .includes(shortcut),
      );
      if (command) {
        event.preventDefault();
        command.click();
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const key = query.trim().toLowerCase();
  const items = commands
    .filter(({ label, detail }) =>
      `${label} ${detail ?? ""}`.toLowerCase().includes(key),
    )
    .map((item) => ({
      ...item,
      run: () => {
        setOpen(false);
        item.run();
      },
    }));
  return (
    <>
      <AppShell {...shell} proposal onCommands={show} />
      {open && (
        <SearchPicker
          title="Search and commands"
          query={query}
          onQuery={setQuery}
          items={items}
          status={items.length ? undefined : "No matching commands."}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
