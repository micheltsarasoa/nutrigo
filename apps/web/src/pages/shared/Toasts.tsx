import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { Rich } from "./Rich.tsx";
import styles from "./Toasts.module.css";

export type Toast = {
  id: number;
  /** With **bold** parts. */
  text: string;
  icon: IconName;
  undo?: () => void;
  /** What to do next. */
  action?: ToastAction;
};
export type ToastAction = { label: string; run: () => void };

type Props = {
  toasts: Toast[];
  /** Above the recipe drawer. */
  above?: boolean;
  onClose: (id: number) => void;
};

/** Messages at the bottom. Each leaves when its bar is empty; pointing at it stops the bar. */
export const Toasts = ({ toasts, above, onClose }: Props) => (
  <div
    className={`${ui.page} ${styles.toasts} ${above ? styles.isAbove : ""}`}
    role="status"
  >
    {toasts.map(({ id, text, icon, undo, action }) => (
      <div
        key={id}
        className={`${styles.toast} ${undo || action ? "" : styles.toastPlain}`}
      >
        <span className={styles.toastIc} aria-hidden="true">
          <Icon name={icon} />
        </span>
        <span className={styles.toastMsg}>
          <Rich text={text} />
        </span>
        {[action, undo && { label: "Undo", run: undo }].map(
          (button) =>
            button && (
              <button
                key={button.label}
                type="button"
                className={styles.toastUndo}
                onClick={() => {
                  onClose(id);
                  button.run();
                }}
              >
                {button.label}
              </button>
            ),
        )}
        <span
          className={styles.toastBar}
          aria-hidden="true"
          onAnimationEnd={() => onClose(id)}
        />
      </div>
    ))}
  </div>
);
