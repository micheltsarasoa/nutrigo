import { type ReactNode, useContext } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import styles from "./TopBar.module.css";

export const TopBar = ({ children }: { children: ReactNode }) => (
  <header className={styles.topbar}>{children}</header>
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
