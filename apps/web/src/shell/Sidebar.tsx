import type { Targets } from "@nutrigo/shared";
import { Icon } from "../design-system/atoms/Icon/index.ts";
import { useNumber } from "../locale.tsx";
import { useTheme } from "../theme.ts";
import { NAV } from "./nav.ts";
import styles from "./Sidebar.module.css";

type Props = {
  /** The href of the current page; undefined on "Page not found". */
  current?: string;
  /** Null when no targets are saved, undefined while they load. */
  targets?: Targets | null;
  onSearch: () => void;
};

/** `.sidebar` of the prototype: a column, an icon rail up to 900 px, a top bar up to 640 px. */
export function Sidebar({ current, targets, onSearch }: Props) {
  return (
    <header className={styles.sidebar}>
      <a className={styles.brand} href="/" aria-label="NutriGo, Today">
        <svg
          className={styles.brandMark}
          viewBox="0 0 36 36"
          aria-hidden="true"
        >
          <rect width="36" height="36" rx="11" />
          <path d="M18 8.5a9.5 9.5 0 1 1-9.1 6.8" />
          <circle cx="8.9" cy="15.3" r="2.6" />
        </svg>
        <span className={styles.brandWord}>
          Nutri<span>Go</span>
        </span>
      </a>
      <nav className={styles.nav} aria-label="Main">
        {NAV.map(({ href, icon, label }) => (
          <a
            key={href}
            className={styles.navLink}
            href={href}
            aria-label={label}
            aria-current={href === current ? "page" : undefined}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
      <div className={styles.sidebarSpacer} />
      {targets !== undefined && <DailyTargets targets={targets} />}
      <ThemeSwitch />
      <Shortcuts current={current} onSearch={onSearch} />
    </header>
  );
}

function DailyTargets({ targets }: { targets: Targets | null }) {
  const number = useNumber();
  return (
    <section className={styles.goal} aria-label="Saved daily targets">
      <div className={styles.goalHead}>
        <span className={styles.goalLbl}>Daily targets</span>
        <a className={styles.linkSm} href="/targets">
          {targets ? "Edit" : "Set"}
        </a>
      </div>
      {targets && (
        <>
          <div className={styles.goalK}>
            {number(targets.kcal)}
            <span>kcal</span>
          </div>
          <ul className={styles.goalMacros}>
            {(["carbs", "protein", "fat"] as const).map(
              (macro) =>
                targets[macro] != null && (
                  <li key={macro} className={styles.mchip} data-macro={macro}>
                    <span className={styles.hidden}>{macro} </span>
                    {targets[macro]} g
                  </li>
                ),
            )}
          </ul>
        </>
      )}
    </section>
  );
}

const THEMES = [
  { value: "auto", label: "Match system", icon: "system" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
] as const;

function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <div className={styles.theme} role="group" aria-label="Theme">
      {THEMES.map(({ value, label, icon }, i) => (
        <button
          key={value}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={theme === value}
          onClick={() => {
            // Up to 900 px only the current theme shows, so its button moves to the next one.
            const single = matchMedia("(max-width: 900px)").matches;
            setTheme(single ? THEMES[(i + 1) % THEMES.length]!.value : value);
          }}
        >
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}

function Shortcuts({ current, onSearch }: Pick<Props, "current" | "onSearch">) {
  const shortcuts = NAV.find((item) => item.href === current)?.shortcuts ?? [];
  return (
    <div className={styles.hints}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K /"
        onClick={onSearch}
      >
        <kbd aria-hidden="true">Ctrl K</kbd>
        Search and commands
      </button>
      {shortcuts.map(({ keys, label }) => (
        <div key={label}>
          {keys.map((key) => (
            <kbd key={key}>{key}</kbd>
          ))}
          {label}
        </div>
      ))}
    </div>
  );
}
