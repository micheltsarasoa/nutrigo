import { useContext } from "react";
import type { Targets } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import type { WeekDay } from "./TodayPage.tsx";
import { addDays, dayName, fullDate } from "./dates.ts";
import styles from "./TopBar.module.css";

type Props = {
  date: string;
  today: string;
  week: WeekDay[];
  targets: Targets | null;
  onDate: (date: string) => void;
};

export function TopBar({ date, today, week, targets, onDate }: Props) {
  const palette = useContext(PaletteContext);
  return (
    <header className={styles.topbar}>
      <div className={styles.datesw}>
        <button
          type="button"
          className={ui.iconBtn}
          aria-label="Previous day"
          aria-keyshortcuts="["
          onClick={() => onDate(addDays(date, -1))}
        >
          <Icon name="prev" />
        </button>
        <h1 className={styles.dateTitle} aria-live="polite">
          <span className={styles.dateTitleRel}>{dayName(date, today)}</span>{" "}
          <span className={styles.dateTitleFull}>{fullDate(date)}</span>
        </h1>
        <button
          type="button"
          className={ui.iconBtn}
          aria-label="Next day"
          aria-keyshortcuts="]"
          onClick={() => onDate(addDays(date, 1))}
        >
          <Icon name="next" />
        </button>
      </div>
      {date !== today && (
        <button
          type="button"
          className={styles.todayBtn}
          aria-keyshortcuts="T"
          onClick={() => onDate(today)}
        >
          Back to today
        </button>
      )}
      <ol className={styles.week} aria-label="This week">
        {week.map((day) => (
          <li key={day.date}>
            <DayButton
              {...day}
              selected={day.date === date}
              today={today}
              goal={targets?.kcal}
              onClick={() => onDate(day.date)}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.searchBtn}
        aria-haspopup="dialog"
        onClick={palette.open}
      >
        <Icon name="search" />
        <span className={styles.searchText} aria-hidden="true">
          Search foods and recipes
        </span>
        <span className={ui.srOnly}>Search foods and recipes</span>
        <kbd className={ui.kbd} aria-hidden="true">
          Ctrl K
        </kbd>
      </button>
    </header>
  );
}

type DayButtonProps = WeekDay & {
  selected: boolean;
  today: string;
  goal?: number;
  onClick: () => void;
};

/** A day with a ring that fills up to the kcal goal. */
function DayButton({
  date,
  eaten,
  planned,
  selected,
  today,
  goal,
  onClick,
}: DayButtonProps) {
  const number = useNumber();
  const future = date > today;
  const kcal = Math.round(future ? planned.kcal : eaten.kcal);
  const share = goal ? kcal / goal : 0;
  return (
    <button
      type="button"
      className={[
        styles.day,
        selected && styles.isSelected,
        date === today && styles.isToday,
        future && styles.isFuture,
        !future && share > 1 && styles.isOver,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-current={date === today ? "date" : undefined}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className={styles.dayDow} aria-hidden="true">
        {fullDate(date).slice(0, 1)}
      </span>
      <span className={styles.dayRing} aria-hidden="true">
        <svg viewBox="0 0 30 30">
          <circle className={styles.dayTrk} cx="15" cy="15" r="12" />
          {share > 0 && (
            <circle
              className={styles.dayArc}
              cx="15"
              cy="15"
              r="12"
              pathLength={100}
              style={{ strokeDasharray: `${Math.min(share, 1) * 100} 100` }}
            />
          )}
        </svg>
        <span className={styles.dayNum}>{Number(date.slice(-2))}</span>
      </span>
      <span className={ui.srOnly}>
        {fullDate(date)}: {number(kcal)} kcal {future ? "planned" : "eaten"}
      </span>
    </button>
  );
}
