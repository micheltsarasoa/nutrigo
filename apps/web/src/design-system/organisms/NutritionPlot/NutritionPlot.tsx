import { Card } from "../../atoms/Card/index.ts";
import styles from "./NutritionPlot.module.css";

type Tone = "green" | "yellow" | "orange" | "grey";

type Props = {
  title: string;
  shape: "triangle" | "scatter";
  labels: string[];
  axes?: {
    xMax: number;
    yMax: number;
    zone: { minKcal: number; maxKcal: number; minProtein: number };
  };
  meals?: readonly { label: string; tone: Tone }[];
  points: {
    id: number;
    title: string;
    href: string;
    x: number;
    y: number;
    tone?: Tone;
  }[];
  embedded?: boolean;
};

export function NutritionPlot({
  title,
  shape,
  labels,
  axes,
  meals,
  points,
  embedded,
}: Props) {
  const plot = (
    <>
      {points.length ? (
        <figure
          className={`${styles.figure} ${embedded ? styles.embedded : ""}`}
        >
          <div
            className={`${styles.area} ${styles[shape]} ${axes ? styles.axes : ""}`}
          >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className={styles.guides}
            >
              {axes && (
                <rect
                  className={styles.zone}
                  x={(100 * axes.zone.minKcal) / axes.xMax}
                  y="0"
                  width={
                    (100 * (axes.zone.maxKcal - axes.zone.minKcal)) / axes.xMax
                  }
                  height={100 * (1 - axes.zone.minProtein / axes.yMax)}
                />
              )}
              {shape === "triangle" ? (
                <path d="M 0 100 L 50 0 L 100 100 Z M 25 50 H 75 M 25 50 L 50 100 L 75 50" />
              ) : (
                <path d="M 0 0 V 100 H 100 M 0 25 H 100 M 0 50 H 100 M 0 75 H 100 M 25 0 V 100 M 50 0 V 100 M 75 0 V 100" />
              )}
            </svg>
            {shape === "triangle" &&
              labels.map((label, index) => (
                <span key={label} data-vertex={index} className={styles.vertex}>
                  {label}
                </span>
              ))}
            {axes &&
              [0, 0.25, 0.5, 0.75, 1].map((fraction) => (
                <span
                  key={fraction}
                  aria-hidden="true"
                  className={styles.ticks}
                >
                  <span
                    className={styles.xTick}
                    style={{ left: `${fraction * 100}%` }}
                  >
                    {Math.round(fraction * axes.xMax)}
                  </span>
                  <span
                    className={styles.yTick}
                    style={{ bottom: `${fraction * 100}%` }}
                  >
                    {Math.round(fraction * axes.yMax)}
                  </span>
                </span>
              ))}
            {points.map(({ id, title, href, x, y, tone = "green" }) => (
              <span
                key={id}
                className={`${styles.point} ${styles[tone] ?? ""}`}
                style={{ left: `${x * 100}%`, bottom: `${y * 100}%` }}
              >
                <a href={href} title={title} aria-label={title} />
              </span>
            ))}
          </div>
          <figcaption className={styles.legend}>
            {shape !== "triangle" &&
              labels.map((label) => <span key={label}>{label}</span>)}
            {axes && (
              <span className={styles.zoneLabel}>
                {axes.zone.minKcal}–{axes.zone.maxKcal} kcal · ≥{" "}
                {axes.zone.minProtein} g protein
              </span>
            )}
            {meals?.map(({ label, tone }) => (
              <span key={label} className={styles.meal} data-tone={tone}>
                {label}
              </span>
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
