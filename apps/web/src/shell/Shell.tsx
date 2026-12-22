import { useState, type ReactNode } from "react";
import type { Targets } from "@nutrigo/shared";
import { SearchPicker } from "../design-system/organisms/SearchPicker/SearchPicker.tsx";
import { navigate } from "../router.ts";
import { NAV } from "./nav.ts";
import { OpenPalette } from "./open-palette.ts";
import { Sidebar } from "./Sidebar.tsx";
import { useShortcuts } from "./use-shortcuts.ts";
import styles from "./Shell.module.css";

type Props = {
  current?: string;
  targets?: Targets | null;
  onSettings: () => void;
  /** The page. Each page renders its own <main>. */
  children: ReactNode;
};

/** What every page shares: the sidebar, the keyboard shortcuts and the command palette. */
export function Shell({ current, targets, onSettings, children }: Props) {
  const [query, setQuery] = useState<string | null>(null); // null: palette closed
  const openPalette = () => setQuery("");
  useShortcuts(openPalette);

  const open = (href: string) => () => navigate(href);
  const commands = [
    ...NAV.map(({ href, label }) => ({
      id: href,
      label,
      detail: "Open page",
      run: open(href),
    })),
    { id: "new-recipe", label: "New recipe", run: open("/recipes/new") },
    {
      id: "new-ingredient",
      label: "New ingredient",
      run: open("/ingredients/new"),
    },
    {
      id: "import",
      label: "Import an ingredient",
      run: open("/ingredients/new#import"),
    },
    { id: "format", label: "Number and money format", run: onSettings },
  ];
  const wanted = query?.trim().toLowerCase() ?? "";
  const found = commands.filter(({ label }) =>
    label.toLowerCase().includes(wanted),
  );

  return (
    <div className={styles.shell} data-design="proposal">
      <Sidebar current={current} targets={targets} onSearch={openPalette} />
      <div className={styles.page}>
        <OpenPalette value={openPalette}>{children}</OpenPalette>
      </div>
      {query !== null && (
        <SearchPicker
          title="Search and commands"
          query={query}
          onQuery={setQuery}
          items={found.map((command) => ({
            ...command,
            run: () => {
              setQuery(null);
              command.run();
            },
          }))}
          status={found.length ? undefined : "No matching commands."}
          onClose={() => setQuery(null)}
        />
      )}
    </div>
  );
}
