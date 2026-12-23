import { useMemo, useState, type ReactNode } from "react";
import type { Targets } from "@nutrigo/shared";
import type { IconName } from "../design-system/atoms/Icon/index.ts";
import { navigate } from "../router.ts";
import { useTheme } from "../theme.ts";
import { fold } from "./fold.ts";
import { NAV } from "./nav.ts";
import { Palette } from "./Palette.tsx";
import {
  type Command,
  type PageCommands,
  PaletteContext,
} from "./palette-commands.ts";
import { PaletteIcon } from "./PaletteIcon.tsx";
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
  const [searching, setSearching] = useState(false);
  const [pageCommands, setPageCommands] = useState<PageCommands | null>(null);
  const [query, setQuery] = useState("");
  const palette = useMemo(
    () => ({
      open: () => {
        setQuery("");
        setSearching(true);
      },
      query,
      setPageCommands: (commands: PageCommands | null) =>
        setPageCommands(() => commands), // a function in a state needs this wrapper
    }),
    [query],
  );
  useShortcuts(palette.open);
  const { setTheme } = useTheme();

  const command = (
    label: string,
    detail: string,
    icon: IconName,
    run: () => void,
  ) => ({ label, detail, icon, run });
  const open = (href: string) => () => navigate(href);
  const everywhere = [
    ...NAV.map(({ href, label, icon }) =>
      command(label, "Open page", icon, open(href)),
    ),
    command("New recipe", "", "add", open("/recipes/new")),
    command("New ingredient", "", "add", open("/ingredients/new")),
    command("Import an ingredient", "", "search", open("/ingredients/import")),
    command("Number and money format", "", "sliders", onSettings),
    command("Switch theme", "Light / dark", "moon", () => {
      const { theme } = document.documentElement.dataset;
      const dark =
        theme === "dark" ||
        (theme !== "light" &&
          matchMedia("(prefers-color-scheme: dark)").matches);
      setTheme(dark ? "light" : "dark");
    }),
  ];
  const commands = (query: string): Command[] => {
    const own = pageCommands?.(query) ?? [];
    const others = everywhere
      .filter(({ label }) => fold(label).includes(fold(query)))
      .filter(({ label }) => !own.some(({ id }) => id === label))
      .map(({ icon, ...rest }) => ({
        ...rest,
        id: rest.label,
        group: "NutriGo",
        mark: <PaletteIcon name={icon} />,
      }));
    return [...own, ...others];
  };

  return (
    <div className={styles.shell} data-design="proposal">
      <Sidebar current={current} targets={targets} onSearch={palette.open} />
      <div className={styles.page}>
        <PaletteContext value={palette}>{children}</PaletteContext>
      </div>
      {searching && (
        <Palette
          commands={commands}
          query={query}
          onQuery={setQuery}
          onClose={() => {
            setSearching(false);
            setQuery("");
          }}
        />
      )}
    </div>
  );
}
