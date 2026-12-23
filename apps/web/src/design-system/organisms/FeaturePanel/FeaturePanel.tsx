import type { ReactNode } from "react";
import styles from "./FeaturePanel.module.css";

type Metric = { label: string; value: ReactNode; detail?: ReactNode };

type Props = {
  label: string;
  title: string;
  media?: ReactNode;
  compactMedia?: boolean;
  metrics?: readonly Metric[];
  children?: ReactNode;
  footer?: ReactNode;
};

export function FeaturePanel({
  label,
  title,
  media,
  compactMedia,
  metrics = [],
  children,
  footer,
}: Props) {
  const layout = media
    ? compactMedia
      ? styles.compact
      : styles.split
    : undefined;
  return (
    <section aria-label={label} className={styles.panel}>
      <div className={layout}>
        {media && <div className={styles.media}>{media}</div>}
        <div className={styles.body}>
          <div>
            <p className={styles.eyebrow}>{label}</p>
            <h2>{title}</h2>
          </div>
          {metrics.length > 0 && (
            <dl className={styles.metrics}>
              {metrics.map(({ label, value, detail }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {value}
                    {detail && <small>{detail}</small>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </div>
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  );
}
