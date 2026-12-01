import { Card } from "../../atoms/Card/index.ts";
import styles from "./NutritionPlot.module.css";

type Props = {
  title: string;
  shape: "triangle" | "scatter";
  labels: string[];
  points: { id: number; title: string; href: string; x: number; y: number }[];
};

export function NutritionPlot({ title, shape, labels, points }: Props) {
  return (
    <Card title={title}>
      {points.length ? (
        <figure className={styles.figure}>
          <div className={styles.area}>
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
            {points.map(({ id, title, href, x, y }) => (
              <a
                key={id}
                href={href}
                className={styles.point}
                title={title}
                aria-label={title}
                style={{ left: `${x * 100}%`, bottom: `${y * 100}%` }}
              />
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
    </Card>
  );
}
