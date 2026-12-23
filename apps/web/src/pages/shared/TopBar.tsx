import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useContext,
} from "react";
import { isoWeekOf, weekDays } from "@nutrigo/shared";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import { addDays } from "./dates.ts";
import styles from "./TopBar.module.css";

type TopBarProps = { className?: string; children: ReactNode };

export const TopBar = ({ className = "", children }: TopBarProps) => (
  <header className={`${styles.topbar} ${className}`}>{children}</header>
);

type DateNavProps = {
  unit: "day" | "week";
  title: string;
  detail: string;
  onPrevious: () => void;
  onNext: () => void;
};

/** The page's title: the day or week shown, between two arrows. */
export const DateNav = ({
  unit,
  title,
  detail,
  onPrevious,
  onNext,
}: DateNavProps) => (
  <div className={styles.datesw}>
    <button
      type="button"
      className={ui.iconBtn}
      aria-label={`Previous ${unit}`}
      aria-keyshortcuts="["
      onClick={onPrevious}
    >
      <Icon name="prev" />
    </button>
    <h1 className={styles.dateTitle} aria-live="polite">
      <span className={styles.dateTitleRel}>{title}</span>{" "}
      <span className={styles.dateTitleFull}>{detail}</span>
    </h1>
    <button
      type="button"
      className={ui.iconBtn}
      aria-label={`Next ${unit}`}
      aria-keyshortcuts="]"
      onClick={onNext}
    >
      <Icon name="next" />
    </button>
  </div>
);

type TodayButtonProps = {
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

/** Goes back to the current day or week. */
export const TodayButton = (props: TodayButtonProps) => (
  <button
    type="button"
    className={styles.todayBtn}
    aria-keyshortcuts="T"
    {...props}
  />
);

type SearchButtonProps = { label: string; icon?: IconName };

/** Looks like a search field, and opens the command palette. */
export function SearchButton({ label, icon = "search" }: SearchButtonProps) {
  const palette = useContext(PaletteContext);
  return (
    <button
      type="button"
      className={styles.searchBtn}
      aria-haspopup="dialog"
      onClick={palette.open}
    >
      <Icon name={icon} />
      <span className={styles.searchText} aria-hidden="true">
        {label}
      </span>
      <span className={ui.srOnly}>{label}</span>
      <kbd className={ui.kbd} aria-hidden="true">
        Ctrl K
      </kbd>
    </button>
  );
}

type PageTitleProps = { title: string; children: ReactNode };

/** The page's name, with one line of figures under it. */
export const PageTitle = ({ title, children }: PageTitleProps) => (
  <div className={styles.ptitle}>
    <h1>{title}</h1>
    <p aria-live="polite">{children}</p>
  </div>
);

type SearchFieldProps = {
  ref: RefObject<HTMLInputElement | null>;
  className?: string;
  label: string;
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  /** ↓ goes to the first result. */
  onDown: () => void;
  onEnter?: () => void;
};

/** The page's own search. The / key goes to it, Esc empties it. */
export function SearchField({
  ref,
  className = "",
  label,
  placeholder,
  query,
  onQuery,
  onDown,
  onEnter = onDown,
}: SearchFieldProps) {
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && query) onQuery("");
    else if (event.key === "ArrowDown") onDown();
    else if (event.key === "Enter") onEnter();
    else return;
    event.preventDefault();
  }
  return (
    <label className={`${ui.field} ${styles.lsearch} ${className}`}>
      <Icon name="search" />
      <input
        ref={ref}
        type="search"
        aria-keyshortcuts="/"
        aria-label={label}
        autoComplete="off"
        placeholder={placeholder}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {query ? (
        <button
          type="button"
          className={ui.iconBtn}
          aria-label="Clear search"
          onClick={() => {
            onQuery("");
            ref.current?.focus();
          }}
        >
          <Icon name="close" />
        </button>
      ) : (
        <kbd className={ui.kbd} aria-hidden="true">
          /
        </kbd>
      )}
    </label>
  );
}

type BarButtonProps = {
  icon: IconName;
  label: string;
  shortcut: string;
  primary?: boolean;
  disabled?: boolean;
  "aria-pressed"?: boolean;
  onClick: () => void;
};

/** A button of the bar and its key. Narrow screens only show the icon. */
export const BarButton = ({
  icon,
  label,
  shortcut,
  primary,
  ...button
}: BarButtonProps) => (
  <button
    type="button"
    className={`${ui.btn} ${primary ? ui.btnPrimary : ui.btnGhost}`}
    aria-keyshortcuts={shortcut}
    {...button}
  >
    <Icon name={icon} />
    <span aria-hidden="true">{label}</span>
    <span className={ui.srOnly}>{label}</span>
    <kbd className={ui.kbd} aria-hidden="true">
      {shortcut}
    </kbd>
  </button>
);

type WeekSwitchProps = {
  isoWeek: string;
  onWeek: (isoWeek: string) => void;
  /** The button with the week's name, `styles.wkbtn`. */
  children: ReactNode;
};

/** The week shown, between two arrows. */
export function WeekSwitch({ isoWeek, onWeek, children }: WeekSwitchProps) {
  const arrow = (weeks: 1 | -1) => (
    <button
      type="button"
      className={ui.iconBtn}
      aria-label={weeks < 0 ? "Previous week" : "Next week"}
      aria-keyshortcuts={weeks < 0 ? "[" : "]"}
      onClick={() =>
        onWeek(isoWeekOf(addDays(weekDays(isoWeek)[0]!, 7 * weeks)))
      }
    >
      <Icon name={weeks < 0 ? "prev" : "next"} />
    </button>
  );
  return (
    <div className={styles.wksw} role="group" aria-label="Week">
      {arrow(-1)}
      {children}
      {arrow(1)}
    </div>
  );
}
