import { type ReactNode, useId } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import styles from "./Card.module.css";

type Props = {
  icon: IconName;
  title: string;
  sub: ReactNode;
  /** On the right of the title. */
  side?: ReactNode;
  children: ReactNode;
};

/** `.pcard` of the prototype: a white block of the page. */
export function PageCard({ icon, title, sub, side, children }: Props) {
  const id = useId();
  return (
    <section className={styles.pcard} aria-labelledby={id}>
      <header className={styles.pcardH}>
        <div>
          <h2 className={styles.pcardT} id={id}>
            <Icon name={icon} />
            {title}
          </h2>
          <p className={styles.pcardS}>{sub}</p>
        </div>
        {side}
      </header>
      {children}
    </section>
  );
}
