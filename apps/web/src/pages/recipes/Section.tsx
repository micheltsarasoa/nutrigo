import type { ReactNode } from "react";
import styles from "./RecipePanel.module.css";

type Props = {
  title: ReactNode;
  /** On the right of the title. */
  side?: ReactNode;
  children: ReactNode;
};

export const Section = ({ title, side, children }: Props) => (
  <section className={styles.cardSec}>
    <div className={styles.secH}>
      <h3>{title}</h3>
      {side}
    </div>
    {children}
  </section>
);
