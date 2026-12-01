import { Card } from "../../atoms/Card/index.ts";
import styles from "./NutritionPlot.module.css";

type Props = {
  title: string;
  shape: "triangle" | "scatter";
  labels: string[];
  points: {
    id: number;
    title: string;
    href: string;
    x: number;
    y: number;
    tone?: "green" | "yellow" | "orange" | "grey";
  }[];
  embedded?: boolean;
};

export function NutritionPlot({
  title,
  shape,
  labels,
  points,
  embedded,
}: Props) {
  const plot = (
    <>
      {points.length ? (
        <figure
          className={`${styles.figure} ${embedded ? styles.embedded : ""}`}
        >
          <div className={`${styles.area} ${styles[shape]}`}>
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className={styles.guides}
            >
              {shape === "triangle" ? (
                <path d="M 0 100 L 50 0 L 100 100 Z M 25 50 H 75 M 25 50 L 50 100 L 75 50" />
              ) : (
                <path d="M 0 0 V 100 H 100 M 0 25 H 100 M 0 50 H 100 M 0 75 H 100 M 25 0 V 100 M 50 0 V 100 M 75 0 V 100" />
              )}
            </svg>
            {points.map(({ id, title, href, x, y, tone = "green" }) => (
              <span
                key={id}
                className={`${styles.point} ${styles[tone]}`}
                style={{ left: `${x * 100}%`, bottom: `${y * 100}%` }}
              >
                <a href={href} title={title} aria-label={title} />
              </span>
            ))}
          </div>
          <figcaption className={styles.legend}>
            {labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </figcaption>
        </figure>
      ) : (
        <p>No nutrition data to plot.</p>
      )}
    </>
  );
  return embedded ? (
    <div>
      <p className={styles.label}>{title}</p>
      {plot}
    </div>
  ) : (
    <Card title={title}>{plot}</Card>
  );
}
