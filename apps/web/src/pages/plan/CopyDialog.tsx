import { MEAL_SHARE, type Plan, weekDays } from "@nutrigo/shared";
import { useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import {
  relativeWeek,
  weekday,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { plural } from "../shared/plural.ts";
import styles from "./Dialogs.module.css";
import { summaryOf, weekOf } from "../shared/week.ts";

type Props = {
  /** The weeks to choose from. */
  sources: Plan[];
  /** The one chosen first, if it has meals. */
  from?: string;
  into: Plan;
  thisWeek: string;
  goal: number;
  saving: boolean;
  problem: string | null;
  onCopy: (from: string, replace: boolean) => void;
  onClose: () => void;
};

const mealsIn = (plan: Plan) =>
  weekOf(plan).reduce((n, day) => n + day.entries.length, 0);

/** Copies the meals of another week into this one. */
export function CopyDialog({
  sources,
  from,
  into,
  thisWeek,
  goal,
  saving,
  problem,
  onCopy,
  onClose,
}: Props) {
  const number = useNumber();
  const filled = sources.filter(mealsIn);
  // The one asked for, else the latest one before this week.
  const first =
    filled.find((plan) => plan.isoWeek === from) ??
    filled.findLast((plan) => plan.isoWeek < into.isoWeek) ??
    filled[0];
  const [source, setSource] = useState(first);
  const [replace, setReplace] = useState(false);
  const here = mealsIn(into);
  const name = (plan: Plan) => `Week ${weekNumberOf(plan.isoWeek)}`;
  const monday = (isoWeek: string) => weekDays(isoWeek)[0]!;
  const week = source && weekOf(source);
  return (
    <Dialog
      className={`${form.isSm} ${styles.dlg}`}
      icon="copy"
      title="Copy a week"
      sub={`Into ${name(into)} · ${weekRange(weekDays(into.isoWeek))}`}
      action={{ label: "Copy meals", disabled: !source || saving }}
      problem={problem}
      onSubmit={() => onCopy(source!.isoWeek, replace)}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        <fieldset className={form.fs}>
          <legend className={form.lbl}>Copy from</legend>
          <div className={styles.wkpick}>
            {sources.map((plan) => {
              const meals = mealsIn(plan);
              return (
                <div key={plan.isoWeek}>
                  <input
                    type="radio"
                    name="copy-from"
                    id={`copy-${plan.isoWeek}`}
                    checked={plan === source}
                    disabled={!meals}
                    onChange={() => setSource(plan)}
                  />
                  <label htmlFor={`copy-${plan.isoWeek}`}>
                    <b>{name(plan)}</b>{" "}
                    <span>
                      {relativeWeek(monday(plan.isoWeek), monday(thisWeek))} ·{" "}
                      {meals ? plural(meals, "meal") : "empty"}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>
        {week ? (
          <>
            <div
              className={styles.miniHeat}
              data-surface="hero"
              aria-hidden="true"
            >
              {week.map(({ date, meals }) => (
                <div key={date} className={styles.heatCol}>
                  <span>{weekday(date)}</span>
                  {meals.map(({ slot, kcal }) => (
                    <i
                      key={slot}
                      className={`${styles.heatCell} ${kcal ? "" : styles.isEmpty}`}
                      style={{
                        opacity: kcal
                          ? 0.3 +
                            0.7 * Math.min(kcal / (MEAL_SHARE[slot] * goal), 1)
                          : 1,
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
            <p className={styles.copySum}>
              <b>{plural(mealsIn(source), "meal")}</b> from {name(source)} (
              {weekRange(weekDays(source.isoWeek))}), averaging{" "}
              <b>
                {number(Math.round(summaryOf(week, goal).average!.kcal))} kcal
              </b>{" "}
              a day. Each lands on the same weekday and meal. Copies on past
              days count as eaten.
            </p>
          </>
        ) : (
          <p className={styles.copySum}>These weeks have no meal to copy.</p>
        )}
        {here > 0 && (
          <fieldset className={form.fs}>
            <legend className={form.lbl}>
              {name(into)} already has {plural(here, "meal")}
            </legend>
            <div className={styles.modepick}>
              <div>
                <input
                  type="radio"
                  name="copy-mode"
                  id="copy-merge"
                  checked={!replace}
                  onChange={() => setReplace(false)}
                />
                <label htmlFor="copy-merge">
                  <b>
                    <Icon name="merge" />
                    Merge
                  </b>{" "}
                  <span>Keep what is here and add the copied meals.</span>
                </label>
              </div>
              <div>
                <input
                  type="radio"
                  name="copy-mode"
                  id="copy-replace"
                  className={styles.isReplace}
                  checked={replace}
                  onChange={() => setReplace(true)}
                />
                <label htmlFor="copy-replace">
                  <b>
                    <Icon name="repeat" />
                    Replace
                  </b>{" "}
                  <span>
                    Remove the {plural(here, "meal")} here first, eaten ones
                    included.
                  </span>
                </label>
              </div>
            </div>
          </fieldset>
        )}
      </div>
    </Dialog>
  );
}
