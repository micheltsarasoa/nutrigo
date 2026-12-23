import type { SuggestedMeal } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { weekday } from "../shared/dates.ts";
import { plural } from "../shared/plural.ts";
import banner from "../shared/Banner.module.css";
import styles from "./Banners.module.css";
import { dayStatus, type WeekDay } from "../shared/week.ts";

type ClearProps = {
  weekNumber: number;
  /** How many planned meals would go. */
  planned: number;
  saving: boolean;
  onKeep: () => void;
  onClear: () => void;
};

export const ClearWeek = ({
  weekNumber,
  planned,
  saving,
  onKeep,
  onClear,
}: ClearProps) => (
  <div
    className={`${banner.banner} ${styles.bannerDanger}`}
    role="alertdialog"
    aria-labelledby="clear-question"
    onKeyDown={(event) => event.key === "Escape" && onKeep()}
  >
    <Icon name="trash" />
    <p id="clear-question">
      Remove the <b>{plural(planned, "planned meal")}</b> of Week {weekNumber}?
      Eaten meals stay in your history.
    </p>
    <div className={banner.bannerActs}>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
        onClick={onKeep}
      >
        Keep
      </button>
      <button
        type="button"
        autoFocus
        className={`${ui.btn} ${ui.btnDanger} ${ui.btnSm}`}
        disabled={saving}
        onClick={onClear}
      >
        Clear week
      </button>
    </div>
  </div>
);

type EmptyProps = {
  weekNumber: number;
  /** Undefined when last week is empty too. */
  onCopy: (() => void) | undefined;
  onDraft: (() => void) | undefined;
};

export const EmptyWeek = ({ weekNumber, onCopy, onDraft }: EmptyProps) => (
  <div className={styles.wempty}>
    <svg
      viewBox="0 0 120 96"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <ellipse className={styles.a} cx="60" cy="58" rx="46" ry="30" />
      <path className={styles.b} d="M20 50h80a40 32 0 0 1-80 0z" />
      <path d="M46 36c0-5 4-6 4-11M60 36c0-5 4-6 4-11M74 36c0-5 4-6 4-11M44 84h32" />
    </svg>
    <div>
      <strong>Week {weekNumber} is a blank page</strong>
      <p>
        Start from last week, let Fill gaps draft it, or drag recipes from the
        drawer.
      </p>
    </div>
    <div className={banner.bannerActs}>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
        disabled={!onCopy}
        onClick={onCopy}
      >
        <Icon name="copy" />
        Copy last week
      </button>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnPrimary} ${ui.btnSm}`}
        disabled={!onDraft}
        onClick={onDraft}
      >
        <Icon name="spark" />
        Draft the week
      </button>
    </div>
  </div>
);

type SuggestionsProps = {
  suggested: SuggestedMeal[];
  week: WeekDay[];
  goal: number;
  saving: boolean;
  onDiscard: () => void;
  onAccept: () => void;
};

/** What the suggestions bring to each day, and one button for all. */
export function Suggestions({
  suggested,
  week,
  goal,
  saving,
  onDiscard,
  onAccept,
}: SuggestionsProps) {
  const number = useNumber();
  const kcalOf = (meals: SuggestedMeal[]) =>
    meals.reduce((sum, meal) => sum + meal.kcal, 0);
  const whole = (kcal: number) => number(Math.round(kcal));
  const effects = week.flatMap(({ date, total }) => {
    const meals = suggested.filter((meal) => meal.date === date);
    if (!meals.length) return [];
    const after = total.kcal + kcalOf(meals);
    return `${weekday(date)} ${whole(total.kcal)} → ${whole(after)}${dayStatus(after, goal) === "on" ? " ✓" : ""}`;
  });
  return (
    <div className={styles.gapbar} role="region" aria-label="Suggestions">
      <span className={styles.insightIc} aria-hidden="true">
        <Icon name="spark" />
      </span>
      <p>
        <b>{plural(suggested.length, "suggestion")}</b> for empty slots · +
        {whole(kcalOf(suggested))} kcal
        <small>{effects.join(" · ")}</small>
      </p>
      <div className={styles.gapbarActs}>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost} ${styles.btnGhost} ${ui.btnSm}`}
          onClick={onDiscard}
        >
          Discard
        </button>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary} ${ui.btnSm}`}
          disabled={saving}
          onClick={onAccept}
        >
          <Icon name="check" />
          Accept all
        </button>
      </div>
    </div>
  );
}
