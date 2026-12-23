import { type GroceryPreview, weekDays } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { weekNumberOf, weekRange } from "../shared/dates.ts";
import hero from "../shared/hero.module.css";
import { plural } from "../shared/plural.ts";
import styles from "./EmptyWeek.module.css";
import mix from "./Hero.module.css";
import { totalsOf } from "./list.ts";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  isoWeek: string;
  /** What the list would hold. Null without a planned meal. */
  preview: GroceryPreview | null;
  /** The planned foods the list leaves out. */
  atHome: number;
  saving: boolean;
  onGenerate: () => void;
  onPlan: () => void;
  /** Starts from this week's meals. Undefined on this week. */
  onCopyPlan?: () => void;
};

/** A week without a list: generate it, or plan some meals first. */
export function EmptyWeek({
  isoWeek,
  preview,
  atHome,
  saving,
  onGenerate,
  onPlan,
  onCopyPlan,
}: Props) {
  const { money, number } = useAmounts();
  // A new item has no id yet: the totals don't need it.
  const totals = totalsOf(
    preview?.items.map((item) => ({ id: 0, ...item })) ?? [],
  );
  const openPlan = (
    <button
      type="button"
      className={`${ui.btn} ${ui.btnGhost}`}
      onClick={onPlan}
    >
      <Icon name="plan" />
      Open the meal plan
    </button>
  );
  return (
    <section className={styles.gem} aria-labelledby="empty-title">
      <Drawing ready={preview !== null} />
      <div className={styles.gemTxt}>
        <p className={`${hero.eyebrow} ${styles.eyebrow}`}>
          Week {weekNumberOf(isoWeek)} · {weekRange(weekDays(isoWeek))}
          {preview && " · plan ready"}
        </p>
        {preview ? (
          <>
            <h2 id="empty-title">This plan has no list yet</h2>
            <p>
              {plural(preview.meals, "meal")} planned. Generating merges every
              recipe’s ingredients per item, rounds each up to whole packs and
              prices it.
            </p>
            <dl className={styles.gemKpis}>
              <Figure label="Items">{totals.count}</Figure>
              <Figure label="Estimate">~{money(totals.estimate)}</Figure>
              <Figure label="At home" note="in your fridge">
                {atHome}
              </Figure>
              <Figure label="kcal">{number(totals.kcal)}</Figure>
            </dl>
            <div
              className={`${mix.mixbar} ${mix.mixbarLight}`}
              aria-hidden="true"
            >
              {totals.aisles
                .filter(({ estimate }) => estimate > 0)
                .map(({ key, colour, estimate }) => (
                  <i
                    key={key}
                    className={colour}
                    style={{ flexGrow: estimate }}
                  />
                ))}
            </div>
            <div className={styles.gemActs}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnPrimary}`}
                disabled={saving}
                onClick={onGenerate}
              >
                <Icon name="spark" />
                Generate list
              </button>
              {openPlan}
            </div>
          </>
        ) : (
          <>
            <h2 id="empty-title">
              No meals planned for week {weekNumberOf(isoWeek)} yet
            </h2>
            <p>
              The list is built from the plan. Plan the week first
              {onCopyPlan &&
                ", or start from this week’s meals and adjust later"}
              .
            </p>
            <div className={styles.gemActs}>
              {openPlan}
              {onCopyPlan && (
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnPrimary}`}
                  disabled={saving}
                  onClick={onCopyPlan}
                >
                  <Icon name="copy" />
                  Copy this week’s plan
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

type FigureProps = { label: string; note?: string; children: ReactNode };

const Figure = ({ label, note, children }: FigureProps) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
    {note && <small>{note}</small>}
  </div>
);

const Drawing = ({ ready }: { ready: boolean }) => (
  <svg className={styles.gemArt} viewBox="0 0 160 120" aria-hidden="true">
    <ellipse className={styles.a} cx="80" cy="80" rx="62" ry="30" />
    <rect className={styles.b} x="34" y="22" width="76" height="72" rx="10" />
    <path className={styles.b} d="M34 40h76M52 14v14M92 14v14" />
    {ready ? (
      <>
        <path className={styles.b} d="M50 58h20M50 72h30" />
        <path className={styles.c} d="m86 62 6 6 12-14" />
      </>
    ) : (
      <path
        className={styles.b}
        d="M50 58h8M66 58h8M82 58h8M50 72h8M66 72h8"
        strokeDasharray="2 4"
      />
    )}
    <path
      className={styles.b}
      d="M104 70h34l-4 22a5 5 0 0 1-5 4h-16a5 5 0 0 1-5-4zM112 70l6-10M130 70l-6-10"
    />
  </svg>
);
