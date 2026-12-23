import { isoWeekOf, weekDays } from "@nutrigo/shared";
import type { KeyboardEvent, RefObject } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import {
  addDays,
  relativeWeek,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import { SearchButton, TopBar } from "../shared/TopBar.tsx";
import styles from "./GroceriesPage.module.css";

type Props = {
  isoWeek: string;
  thisWeek: string;
  /** "58 items". Null while the list loads. */
  detail: string | null;
  /** The menu to switch week. */
  weeks: MenuItem[];
  wide: boolean;
  hasList: boolean;
  search: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (query: string) => void;
  onWeek: (isoWeek: string) => void;
  onStore: () => void;
  onAdd: () => void;
};

/** The top of the page: the week, the search and the two main buttons. */
export function GroceriesBar({
  isoWeek,
  thisWeek,
  detail,
  weeks,
  wide,
  hasList,
  search,
  query,
  onQuery,
  onWeek,
  onStore,
  onAdd,
}: Props) {
  const days = weekDays(isoWeek);
  const weekName = `Week ${weekNumberOf(isoWeek)}`;
  const weekAt = (n: number) => isoWeekOf(addDays(days[0]!, 7 * n));

  function onSearchKey(event: KeyboardEvent) {
    if (event.key === "Escape" && query) onQuery("");
    else if (event.key === "ArrowDown" || event.key === "Enter")
      document.querySelector<HTMLElement>("tbody tr[id]")?.focus();
    else return;
    event.preventDefault();
  }

  return (
    <TopBar>
      <div className={styles.ptitle}>
        <h1>Groceries</h1>
        <p aria-live="polite">
          {weekName} · {relativeWeek(days[0]!, weekDays(thisWeek)[0]!)}
          {detail && ` · ${detail}`}
        </p>
      </div>
      <div className={styles.wksw} role="group" aria-label="Week">
        <button
          type="button"
          className={ui.iconBtn}
          aria-label="Previous week"
          aria-keyshortcuts="["
          onClick={() => onWeek(weekAt(-1))}
        >
          <Icon name="prev" />
        </button>
        <MenuButton
          className={styles.wkbtn}
          label={`W${weekNumberOf(isoWeek)} ${weekRange(days)}: switch week`}
          title="Switch week"
          items={weeks}
        >
          <b>W{weekNumberOf(isoWeek)}</b>{" "}
          <span>{weekRange(days).slice(0, -5)}</span>
          <Icon name="chevron" />
        </MenuButton>
        <button
          type="button"
          className={ui.iconBtn}
          aria-label="Next week"
          aria-keyshortcuts="]"
          onClick={() => onWeek(weekAt(1))}
        >
          <Icon name="next" />
        </button>
      </div>
      <label className={`${ui.field} ${styles.lsearch}`}>
        <Icon name="search" />
        <input
          ref={search}
          type="search"
          aria-keyshortcuts="/"
          aria-label="Search groceries"
          autoComplete="off"
          placeholder="Search: avoine, lait, paper…"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={onSearchKey}
        />
        {query ? (
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Clear search"
            onClick={() => onQuery("")}
          >
            <Icon name="close" />
          </button>
        ) : (
          <kbd className={ui.kbd} aria-hidden="true">
            /
          </kbd>
        )}
      </label>
      <div className={styles.tbActs}>
        <SearchButton label="Commands" icon="spark" />
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost}`}
          aria-keyshortcuts="S"
          disabled={!hasList}
          onClick={onStore}
        >
          <Icon name="store" />
          <span aria-hidden="true">Store mode</span>
          <span className={ui.srOnly}>Store mode</span>
          <kbd className={ui.kbd} aria-hidden="true">
            S
          </kbd>
        </button>
        {wide && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary}`}
            aria-keyshortcuts="A"
            disabled={!hasList}
            onClick={onAdd}
          >
            <Icon name="add" />
            <span aria-hidden="true">Add item</span>
            <span className={ui.srOnly}>Add item</span>
            <kbd className={ui.kbd} aria-hidden="true">
              A
            </kbd>
          </button>
        )}
      </div>
    </TopBar>
  );
}
