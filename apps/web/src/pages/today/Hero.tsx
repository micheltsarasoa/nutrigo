import type { MealType, Targets } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import type { Advice } from "./advice.ts";
import { Count } from "../shared/Count.tsx";
import { type Day, headline, percent } from "../shared/day.ts";
import hero from "../shared/hero.module.css";
import styles from "./Hero.module.css";
import { Orbit } from "./Orbit.tsx";
import { Rich } from "../shared/Rich.tsx";

type Props = {
  day: Day;
  date: string;
  today: string;
  /** Null: no goal is saved, so there is nothing to compare with. */
  targets: Targets | null;
  focus: MealType | null;
  advice: Advice | null;
  saving: boolean;
  onFollow: (action: NonNullable<Advice["action"]>) => void;
};

/** The green card: what is eaten and planned, against the goals. */
export function Hero({ day, date, today, targets, focus, ...tip }: Props) {
  const number = useNumber();
  const { eaten, planned } = day;
  const title = headline(day, date, today, targets, number);
  const figures = [
    { label: "Eaten", kcal: eaten.kcal, swatch: styles.sw },
    {
      label: "Planned",
      kcal: planned.kcal,
      swatch: `${styles.sw} ${styles.swPlan}`,
    },
    { label: "Goal", kcal: targets?.kcal },
    { label: "Projected", kcal: eaten.kcal + planned.kcal },
  ];
  return (
    <section
      className={styles.hero}
      data-surface="hero"
      aria-labelledby="hero-title"
    >
      <div className={hero.heroAura} aria-hidden="true" />
      {targets && (
        <Orbit
          day={day}
          date={date}
          today={today}
          targets={targets}
          focus={focus}
          label={`${number(Math.round(eaten.kcal))} kcal eaten and ${number(Math.round(planned.kcal))} planned, goal ${number(targets.kcal)}`}
        />
      )}
      <div className={styles.heroBody}>
        <div>
          <p className={hero.eyebrow}>Calories &amp; macros</p>
          <h2 className={hero.heroTitle} id="hero-title">
            {title}
          </h2>
        </div>
        <dl className={hero.kpis}>
          {figures.map(({ label, kcal, swatch }) => (
            <div key={label} className={hero.kpi}>
              <dt>
                {swatch && <i className={swatch} />}
                {label}
              </dt>
              <dd>
                <b>{kcal === undefined ? "–" : <Count value={kcal} />}</b>
                <span>kcal</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className={styles.macros}>
          <MacroBar
            name="Carbs"
            colour={styles.macroC}
            eaten={eaten.carbs}
            planned={planned.carbs}
            goal={targets?.carbs}
            future={date > today}
          />
          <MacroBar
            name="Protein"
            colour={styles.macroP}
            eaten={eaten.protein}
            planned={planned.protein}
            goal={targets?.protein}
            future={date > today}
          />
          <MacroBar
            name="Fat"
            colour={styles.macroF}
            eaten={eaten.fat}
            planned={planned.fat}
            goal={targets?.fat}
            future={date > today}
          />
        </div>
        {targets ? <Insight {...tip} /> : <a href="/targets">Set targets</a>}
      </div>
    </section>
  );
}

type MacroBarProps = {
  name: string;
  colour: string | undefined;
  eaten: number;
  planned: number;
  goal: number | null | undefined;
  /** A day to come: its planned grams are the main figure. */
  future: boolean;
};

function MacroBar({
  name,
  colour,
  eaten,
  planned,
  goal,
  future,
}: MacroBarProps) {
  const shown = Math.round(future ? planned : eaten);
  const done = goal ? Math.min((eaten / goal) * 100, 100) : 0;
  const next = goal ? Math.min((planned / goal) * 100, 100 - done) : 0;
  const over = !future && goal != null && eaten > goal;
  const notes = [
    goal != null &&
      !future &&
      (over
        ? `+${Math.round(eaten - goal)} g over ▲`
        : `${Math.round(goal - eaten)} g left`),
    planned > 0.5 &&
      !over &&
      `${Math.round(planned)}${future ? " g" : ""} planned`,
  ].filter(Boolean);
  return (
    <div className={`${styles.macro} ${colour}`}>
      <div className={styles.macroHead}>
        <span className={styles.macroName}>
          <i />
          {name}
        </span>
        <span className={styles.macroPct}>{goal && percent(shown, goal)}</span>
      </div>
      <div className={styles.macroVal}>
        <b>
          <Count value={shown} />
        </b>{" "}
        {goal != null && `/ ${goal} `}g
      </div>
      <div className={styles.macroBar} aria-hidden="true">
        <span
          className={styles.macroPlan}
          style={{ left: `${done}%`, width: `${next}%` }}
        />
        <span className={styles.macroFill} style={{ width: `${done}%` }} />
      </div>
      <p className={`${styles.macroLeft} ${over ? styles.isOver : ""}`}>
        {notes.join(" · ")}
      </p>
    </div>
  );
}

type InsightProps = Pick<Props, "advice" | "saving" | "onFollow">;

function Insight({ advice, saving, onFollow }: InsightProps) {
  if (!advice) return null;
  const { text, action } = advice;
  return (
    <div className={hero.insight}>
      <span className={hero.insightIc} aria-hidden="true">
        <Icon name="spark" />
      </span>
      <p key={text} className={hero.insightText}>
        <Rich text={text} />
      </p>
      {action && (
        <button
          type="button"
          className={hero.insightBtn}
          disabled={saving}
          onClick={() => onFollow(action)}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
