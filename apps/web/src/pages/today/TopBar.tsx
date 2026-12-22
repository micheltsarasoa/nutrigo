import type { Targets } from "@nutrigo/shared";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import type { WeekDay } from "./TodayPage.tsx";
import { addDays, dayName, fullDate } from "../shared/dates.ts";
import {
  DateNav,
  SearchButton,
  TodayButton,
  TopBar as Bar,
} from "../shared/TopBar.tsx";
import styles from "./TopBar.module.css";

type Props = {
  date: string;
  today: string;
  week: WeekDay[];
  targets: Targets | null;
  onDate: (date: string) => void;
};

export const TopBar = ({ date, today, week, targets, onDate }: Props) => (
  <Bar>
    <DateNav
      unit="day"
      title={dayName(date, today)}
      detail={fullDate(date)}
      onPrevious={() => onDate(addDays(date, -1))}
      onNext={() => onDate(addDays(date, 1))}
    />
    {date !== today && (
      <TodayButton onClick={() => onDate(today)}>Back to today</TodayButton>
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
    <SearchButton label="Search foods and recipes" />
  </Bar>
);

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
