import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { plural } from "../shared/plural.ts";
import { daysUntil, SOON } from "./fridge.ts";
import styles from "./FridgePage.module.css";
import { dayMonth } from "./use-text.ts";

type TagProps = {
  /** "ready" is "good" with a tick. */
  kind?: "ready" | "good" | "low" | "past";
  title?: string;
  children: ReactNode;
};

/** A small label: grey, green, yellow, or red. */
export const Tag = ({ kind, title, children }: TagProps) => (
  <span
    className={`${styles.tag} ${kind ? styles[kind === "ready" ? "good" : kind] : ""}`}
    title={title}
  >
    {kind === "ready" && <Icon name="check" />}
    {children}
  </span>
);

/** "1 day past", "Tomorrow", "5 days left", or the date when there is time. */
export function UseBy({ date, today }: { date: string | null; today: string }) {
  if (!date) return <span className={styles.none}>—</span>;
  const days = daysUntil(date, today);
  if (days > SOON) return dayMonth(date);
  const title = `Use by ${dayMonth(date)}`;
  if (days < 0)
    return (
      <Tag kind="past" title={title}>
        {plural(-days, "day")} past
      </Tag>
    );
  return (
    <Tag kind="low" title={title}>
      {["Today", "Tomorrow"][days] ?? `${days} days left`}
    </Tag>
  );
}

type TabProps = {
  isOn: boolean;
  count?: number;
  onClick: () => void;
  children: ReactNode;
};

export const Tab = ({ isOn, count, onClick, children }: TabProps) => (
  <button
    type="button"
    className={styles.tab}
    aria-pressed={isOn}
    onClick={onClick}
  >
    {children}
    {count !== undefined && <small>{count}</small>}
  </button>
);

type EmptyProps = {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
};

export const Empty = ({ title, text, action, onAction }: EmptyProps) => (
  <div className={styles.empty}>
    <h3>{title}</h3>
    {text}
    <br />
    <button
      type="button"
      className={`${ui.btn} ${ui.btnSoft}`}
      onClick={onAction}
    >
      {action}
    </button>
  </div>
);
