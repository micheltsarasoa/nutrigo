import type { ReactNode } from "react";
import ui from "../../shell/ui.module.css";
import styles from "./ChartTip.module.css";

type Props = {
  title: string;
  when: string;
  /** In pixels, in the window: the tip sits above this point. */
  at: { x: number; y: number };
  rows: { mark?: string; label: string; value: string }[];
  children: ReactNode;
};

/** The figures of one week, over a chart. */
export const ChartTip = ({ title, when, at, rows, children }: Props) => (
  <div
    ref={(node) => node?.showPopover?.()}
    popover="manual"
    role="tooltip"
    className={`${ui.page} ${styles.tip} ${styles.tipChart}`}
    style={{ left: `clamp(148px, ${at.x}px, 100vw - 148px)`, top: at.y - 14 }}
  >
    <div className={styles.ctipH}>
      <b>{title}</b>
      <span>{when}</span>
    </div>
    {rows.map(({ mark, label, value }) => (
      <div key={label} className={styles.ctipR}>
        <i className={mark} />
        <span>{label}</span>
        <b>{value}</b>
      </div>
    ))}
    <p className={styles.ctipN}>{children}</p>
  </div>
);
