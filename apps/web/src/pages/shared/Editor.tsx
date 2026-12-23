import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { Dialog } from "./Dialog.tsx";
import form from "./Dialog.module.css";
import styles from "./Editor.module.css";
import hero from "./hero.module.css";
import { plural } from "./plural.ts";

type EditorProps = {
  className?: string;
  title: string;
  sub: string;
  /** The main button. */
  action: string;
  /** What has a problem: "3 fields to fix". */
  thing: string;
  /** How many are shown. */
  problemCount: number;
  /** Closing asks first. */
  isChanged: boolean;
  saving: boolean;
  /** A failed save. */
  problem: string | null;
  /** False when something has to be fixed: the first field with a problem gets the focus. */
  onSave: () => boolean;
  onDiscard: () => void;
  onClose: () => void;
  /** The form, then the live preview. */
  children: [ReactNode, ReactNode];
};

/** `#editor` of the prototype: a form on the left, what it gives on the right, live. */
export function Editor({
  className = "",
  title,
  sub,
  action,
  thing,
  problemCount,
  isChanged,
  saving,
  problem,
  onSave,
  onDiscard,
  onClose,
  children: [fields, live],
}: EditorProps) {
  const [refused, setRefused] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  function focusFirstProblem() {
    const field = body.current!.querySelector<HTMLElement>(
      "[aria-invalid=true], [data-invalid=true]",
    );
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center" });
  }
  useEffect(() => {
    if (refused) focusFirstProblem();
  }, [refused]);

  function keepEditing() {
    flushSync(() => setDiscarding(false));
    const form = body.current!.closest("form")!;
    form.querySelector<HTMLElement>("[type=submit]")!.focus();
  }
  function close() {
    if (discarding) keepEditing();
    else if (isChanged) setDiscarding(true);
    else onClose();
  }
  return (
    <Dialog
      className={`${styles.isEditor} ${className}`}
      icon="edit"
      title={title}
      sub={sub}
      action={{ label: action, icon: "check", disabled: saving }}
      problem={problem}
      footStart={
        discarding ? (
          <div className={form.delc} role="group" aria-label="Unsaved changes">
            <span>Discard your changes?</span>
            <button
              type="button"
              autoFocus
              className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
              onClick={keepEditing}
            >
              Keep editing
            </button>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSm} ${ui.btnDanger}`}
              onClick={onDiscard}
            >
              Discard
            </button>
          </div>
        ) : (
          problemCount > 0 && (
            <button
              type="button"
              className={styles.edfootErr}
              onClick={focusFirstProblem}
            >
              <Icon name="alert" />
              <span>{plural(problemCount, thing)} to fix</span>
            </button>
          )
        )
      }
      footEnd={
        <span className={styles.edfootHint}>
          <kbd className={ui.kbd}>Ctrl</kbd>
          <kbd className={ui.kbd}>Enter</kbd> save
        </span>
      }
      onSubmit={() => onSave() || setRefused(refused + 1)}
      onClose={close}
    >
      <div ref={body} className={styles.ed}>
        <div className={styles.edForm}>{fields}</div>
        {live}
      </div>
    </Dialog>
  );
}

type SectionProps = {
  number: number;
  title: string;
  /** On the right of the title. */
  side?: string;
  children: ReactNode;
};

/** One of the numbered parts of the form. */
export function EditorSection({ number, title, side, children }: SectionProps) {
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

type FieldProps = {
  id: string;
  label: ReactNode;
  isOptional?: boolean;
  problem?: string;
  /** The field, with what links it to its label and its problem. */
  children: (aria: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string;
  }) => ReactNode;
};

export function Field({
  id,
  label,
  isOptional,
  problem,
  children,
}: FieldProps) {
  const problemId = `${id}-problem`;
  return (
    <div className={styles.fld}>
      <label className={`${form.lbl} ${styles.lbl}`} htmlFor={id}>
        {label}
        {isOptional && <span className={styles.optional}> (optional)</span>}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(problem),
        "aria-describedby": problemId,
      })}
      <p
        className={`${form.err} ${styles.err}`}
        id={problemId}
        aria-live="polite"
      >
        {problem}
      </p>
    </div>
  );
}

type LiveProps = {
  label: string;
  /** Its picture. */
  art: ReactNode;
  name: string;
  /** Instead of an empty name. */
  unnamed: string;
  sub: string;
  children: ReactNode;
};

/** The right side: the thing as it is written. */
export const LivePreview = ({
  label,
  art,
  name,
  unnamed,
  sub,
  children,
}: LiveProps) => (
  <aside
    className={styles.edLive}
    data-surface="hero"
    aria-label={label}
    // It scrolls, so the keyboard must reach it.
    tabIndex={0}
  >
    <div className={styles.lvHead}>
      <span className={styles.lvArt} aria-hidden="true">
        {art}
      </span>
      <div>
        <p className={hero.eyebrow}>Live preview</p>
        <p className={`${styles.lvName} ${name ? "" : styles.isEmpty}`}>
          {name || unnamed}
        </p>
        <p className={styles.lvSub}>{sub}</p>
      </div>
    </div>
    {children}
  </aside>
);
