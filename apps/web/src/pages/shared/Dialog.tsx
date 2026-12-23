import { type ReactNode, useEffect, useId, useRef } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import styles from "./Dialog.module.css";

type Props = {
  className?: string;
  icon?: IconName;
  title: string;
  sub: string;
  /** The main button. It submits the form, like Enter in a field. */
  action: { label: string; icon?: IconName; disabled: boolean };
  /** A failed save. */
  problem?: string | null;
  /** On the left of the buttons. */
  footStart?: ReactNode;
  /** Just before the buttons. */
  footEnd?: ReactNode;
  onSubmit: () => void;
  onClose: () => void;
  /** The Esc key. Closes unless given. */
  onEscape?: () => void;
  children: ReactNode;
};

/** A window with a form: title, body, Cancel and one main button. Open while it is rendered. */
export function Dialog({
  className = "",
  icon,
  title,
  sub,
  action,
  problem,
  footStart,
  footEnd,
  onSubmit,
  onClose,
  onEscape = onClose,
  children,
}: Props) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    // The browser would take the first button, which is Close.
    const field = "input:checked, input:not([type=radio])";
    const first = node.querySelector<HTMLElement>(field);
    (first ?? node.querySelector<HTMLElement>("[type=submit]"))?.focus();
    return () => node.close();
  }, []);
  const text = (
    <div>
      <h2 className={styles.dlgTitle} id={titleId}>
        {title}
      </h2>
      <p className={styles.dlgSub}>{sub}</p>
    </div>
  );
  return (
    <dialog
      ref={dialog}
      className={`${ui.page} ${styles.dlg} ${className}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onEscape();
      }}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
    >
      <form
        className={styles.dlgForm}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!action.disabled) onSubmit();
        }}
      >
        <header className={styles.dlgHead}>
          {icon ? (
            <div className={styles.dlgTitlebox}>
              <span className={styles.insightIc} aria-hidden="true">
                <Icon name={icon} />
              </span>
              {text}
            </div>
          ) : (
            text
          )}
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Close"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
        <footer className={styles.dlgFoot}>
          {problem && (
            <p className={styles.err} role="alert">
              {problem}
            </p>
          )}
          {footStart}
          <span className={styles.spacer} />
          {footEnd}
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`${ui.btn} ${ui.btnPrimary}`}
            disabled={action.disabled}
          >
            {action.icon && <Icon name={action.icon} />}
            {action.label}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
