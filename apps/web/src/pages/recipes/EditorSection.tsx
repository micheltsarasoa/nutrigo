import { type ReactNode, useId } from "react";
import styles from "./Editor.module.css";

type Props = {
  number: number;
  title: string;
  /** On the right of the title. */
  side?: string;
  children: ReactNode;
};

/** One of the four numbered parts of the editor. */
export function EditorSection({ number, title, side, children }: Props) {
  const id = useId();
  return (
    <section className={styles.edSec} aria-labelledby={id}>
      <div className={styles.edSecH}>
        <h3 id={id}>
          <span aria-hidden="true">{number}</span>
          {title}
        </h3>
        {side && <small>{side}</small>}
      </div>
      {children}
    </section>
  );
}
