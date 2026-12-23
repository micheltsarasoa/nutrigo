import { isoWeekOf, weekDays } from "@nutrigo/shared";
import type { RefObject } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import {
  addDays,
  relativeWeek,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import bar from "../shared/TopBar.module.css";
import {
  BarButton,
  PageTitle,
  SearchButton,
  SearchField,
  TopBar,
} from "../shared/TopBar.tsx";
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

  return (
    <TopBar>
      <PageTitle title="Groceries">
        {weekName} · {relativeWeek(days[0]!, weekDays(thisWeek)[0]!)}
        {detail && ` · ${detail}`}
      </PageTitle>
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
      <SearchField
        ref={search}
        label="Search groceries"
        placeholder="Search: avoine, lait, paper…"
        query={query}
        onQuery={onQuery}
        onDown={() =>
          document.querySelector<HTMLElement>("tbody tr[id]")?.focus()
        }
      />
      <div className={`${bar.tbActs} ${styles.tbActs}`}>
        <SearchButton label="Commands" icon="spark" />
        <BarButton
          icon="store"
          label="Store mode"
          shortcut="S"
          disabled={!hasList}
          onClick={onStore}
        />
        {wide && (
          <BarButton
            icon="add"
            label="Add item"
            shortcut="A"
            primary
            disabled={!hasList}
            onClick={onAdd}
          />
        )}
      </div>
    </TopBar>
  );
}
