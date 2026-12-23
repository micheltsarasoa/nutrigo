import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import styles from "./Panel.module.css";

type Props = {
  /** What it shows: "recipe". */
  thing: string;
  /** The name of the one shown. */
  name: string | undefined;
  /** Its place in the list behind: 3 of 25. */
  place: { at: number; of: number } | null;
  crumb: ReactNode;
  /** The buttons at the top right, before Close. */
  actions: ReactNode;
  /** The messages: the panel stands above the rest of the page. */
  toasts: ReactNode;
  className?: string;
  onMove: (step: 1 | -1) => void;
  onClose: () => void;
  children: ReactNode;
};

/** `#sheet` of the prototype: one thing of a list, over it. Open while it is rendered. */
export function Panel({
  thing,
  name,
  place,
  crumb,
  actions,
  toasts,
  className = "",
  onMove,
  onClose,
  children,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // A layout effect: see Dialog.
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const alone = !place || place.of < 2;
  return (
    <dialog
      ref={dialog}
      className={`${ui.page} ${styles.sheet}`}
      aria-label={name ?? thing[0]!.toUpperCase() + thing.slice(1)}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
    >
      <div className={`${styles.sh} ${className}`}>
        <div className={styles.shBar}>
          <BarIcon
            label={`Previous ${thing}`}
            icon="prev"
            aria-keyshortcuts="ArrowLeft"
            disabled={alone}
            onClick={() => onMove(-1)}
          />
          <BarIcon
            label={`Next ${thing}`}
            icon="next"
            aria-keyshortcuts="ArrowRight"
            disabled={alone}
            onClick={() => onMove(1)}
          />
          {place && (
            <span className={styles.shPos}>
              {place.at} / {place.of}
            </span>
          )}
          <span className={styles.shCrumb}>{crumb}</span>
          {actions}
          <BarIcon label="Close" icon="close" onClick={onClose} />
        </div>
        <div className={styles.shScroll}>{children}</div>
      </div>
      {toasts}
    </dialog>
  );
}

type BarIconProps = {
  label: string;
  icon: IconName;
  disabled?: boolean;
  "aria-pressed"?: boolean;
  "aria-keyshortcuts"?: string;
  onClick: () => void;
};

export const BarIcon = ({ label, icon, ...button }: BarIconProps) => (
  <button
    type="button"
    className={`${ui.iconBtn} ${styles.iconBtn}`}
    aria-label={label}
    title={label}
    {...button}
  >
    <Icon name={icon} />
  </button>
);

type FactProps = { icon: IconName; name: string; children: ReactNode };

/** One of the figures in a row, under the head. */
export const Fact = ({ icon, name, children }: FactProps) => (
  <div className={styles.meta}>
    <dt>
      <Icon name={icon} />
      {name}
    </dt>
    <dd>{children}</dd>
  </div>
);

type SectionProps = {
  title: ReactNode;
  /** On the right of the title. */
  side?: ReactNode;
  children: ReactNode;
};

export const Section = ({ title, side, children }: SectionProps) => (
  <section className={styles.cardSec}>
    <div className={styles.secH}>
      <h3>{title}</h3>
      {side}
    </div>
    {children}
  </section>
);
