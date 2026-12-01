import { Button } from "../../atoms/Button/index.ts";
import styles from "./ActionList.module.css";

export type ListAction = {
  id: string;
  label: string;
  detail?: string;
  run: () => void;
};

export function ActionList({ items }: { items: readonly ListAction[] }) {
  return (
    <ul className={styles.list}>
      {items.map(({ id, label, detail, run }) => (
        <li key={id}>
          <Button variant="ghost" block onClick={run}>
            <span className={styles.action}>
              {label}
              {detail && <span className={styles.detail}>{detail}</span>}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
