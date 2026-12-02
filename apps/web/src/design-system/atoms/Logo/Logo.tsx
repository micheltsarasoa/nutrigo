import styles from "./Logo.module.css";

type Props = {
  size?: "sm" | "md" | "lg";
  /** Adds the "NutriGo" wordmark next to the mark (the sidebar lockup). */
  wordmark?: boolean;
  orbit?: boolean;
};

// The two-bowl mark from design/source (.sidebar__brand), on its own 26 grid.
export function Logo({ size = "md", wordmark = false, orbit = false }: Props) {
  return (
    <span
      className={`${styles.logo} ${styles[size]} ${orbit ? styles.orbit : ""}`}
    >
      <svg
        className={styles.mark}
        viewBox={orbit ? "0 0 36 36" : "0 0 26 26"}
        focusable="false"
        {...(wordmark
          ? { "aria-hidden": true }
          : { role: "img", "aria-label": "NutriGo" })}
      >
        {orbit ? (
          <>
            <rect className={styles.tile} width="36" height="36" rx="11" />
            <path className={styles.track} d="M18 8.5a9.5 9.5 0 1 1-9.1 6.8" />
            <circle className={styles.dot} cx="8.9" cy="15.3" r="2.6" />
          </>
        ) : (
          <>
            <path className={styles.top} d="M4 3.5h18a9 9 0 0 1-18 0z" />
            <path className={styles.bottom} d="M4 14h18a9 9 0 0 1-18 0z" />
          </>
        )}
      </svg>
      {wordmark && <span className={styles.wordmark}>NutriGo</span>}
    </span>
  );
}
