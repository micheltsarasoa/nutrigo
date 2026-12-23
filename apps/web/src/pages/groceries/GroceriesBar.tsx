import { weekDays } from "@nutrigo/shared";
import type { RefObject } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { relativeWeek, weekNumberOf, weekRange } from "../shared/dates.ts";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import bar from "../shared/TopBar.module.css";
import {
  BarButton,
  PageTitle,
  SearchButton,
  SearchField,
  TopBar,
  WeekSwitch,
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
  /** There is something to buy. */
  hasItems: boolean;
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
  hasItems,
  search,
  query,
  onQuery,
  onWeek,
  onStore,
  onAdd,
}: Props) {
  const days = weekDays(isoWeek);
  const weekName = `Week ${weekNumberOf(isoWeek)}`;

  return (
    <TopBar>
      <PageTitle title="Groceries">
        {weekName} · {relativeWeek(days[0]!, weekDays(thisWeek)[0]!)}
        {detail && ` · ${detail}`}
      </PageTitle>
      <WeekSwitch isoWeek={isoWeek} onWeek={onWeek}>
        <MenuButton
          className={bar.wkbtn}
          label={`W${weekNumberOf(isoWeek)} ${weekRange(days)}: switch week`}
          title="Switch week"
          items={weeks}
        >
          <b>W{weekNumberOf(isoWeek)}</b>{" "}
          <span className={styles.wkRange}>{weekRange(days).slice(0, -5)}</span>
          <Icon name="chevron" />
        </MenuButton>
      </WeekSwitch>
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
          disabled={!hasItems}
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
