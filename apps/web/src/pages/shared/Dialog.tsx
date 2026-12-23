import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import styles from "./Dialog.module.css";

type Props = {
  className?: string;
  icon?: IconName;
  title: string;
  sub: string;
  /** The main button. It submits the form, like Enter in a field. */
  action?: {
    label: string;
    icon?: IconName;
    disabled: boolean;
    /** Like "Control+S Meta+S". */
    shortcut?: string;
    /** In red. */
    isDanger?: boolean;
  };
  /** A question about something that goes away: the main button is red, and the other one has the focus. */
  danger?: boolean;
  /** The icon in yellow. */
  warning?: boolean;
  /** On the right of the title. */
  headEnd?: ReactNode;
  /** Null: no such button. */
  cancel?: ReactNode;
  /** The other button. Closes unless given. */
  onCancel?: () => void;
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
  danger = false,
  warning = false,
  headEnd,
  cancel = "Cancel",
  problem,
  footStart,
  footEnd,
  onSubmit,
  onClose,
  onEscape = onClose,
  onCancel = onClose,
  children,
}: Props) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  // A layout effect closes it while it is still in the page: the browser gives the focus back.
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    // The browser would take the first button, which is Close.
    const field = danger
      ? "footer button"
      : "input:checked, input:not([type=radio])";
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
      role={danger ? "alertdialog" : undefined}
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
          if (!action?.disabled) onSubmit();
        }}
        // From a field where Enter has another use.
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey))
            return;
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }}
      >
        <div className={styles.dlgHead}>
          {icon ? (
            <div className={styles.dlgTitlebox}>
              <span
                className={`${styles.insightIc} ${danger ? styles.isDanger : warning ? styles.isWarning : ""}`}
                aria-hidden="true"
              >
                <Icon name={icon} />
              </span>
              {text}
            </div>
          ) : (
            text
          )}
          {headEnd}
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Close"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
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
          {cancel !== null && (
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost}`}
              onClick={onCancel}
            >
              {cancel}
            </button>
          )}
          {action && (
            <button
              type="submit"
              className={`${ui.btn} ${danger || action.isDanger ? ui.btnDanger : ui.btnPrimary}`}
              aria-keyshortcuts={action.shortcut}
              disabled={action.disabled}
            >
              {action.icon && <Icon name={action.icon} />}
              {action.label}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
