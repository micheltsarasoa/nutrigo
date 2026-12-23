import type { Category } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import styles from "./bits.module.css";
import { type PantryFood, SOURCES } from "./pantry.ts";

type CategoryChipProps = { category: Category; isSmall?: boolean };

export function CategoryChip({ category, isSmall }: CategoryChipProps) {
  const { name, colour } = categoryInfo(category);
  return (
    <span
      className={`${styles.cchip} ${isSmall ? styles.cchipSm : ""} ${colour}`}
    >
      <Icon name={`food-${category}`} />
      {name}
    </span>
  );
}

const SOURCE_COLOUR = {
  ciqual: styles.srcCiqual,
  off: styles.srcOff,
  ai_estimate: styles.srcAi,
};

type SourceProps = { food: PantryFood };

/** Beside a name: CIQUAL, OFF or AI. Nothing for a food typed by hand. */
export const SourceMark = ({ food: { source } }: SourceProps) =>
  source !== "manual" && (
    <span
      className={`${ui.src} ${SOURCE_COLOUR[source]}`}
      title={SOURCES[source].name}
    >
      {source === "ai_estimate" && <Icon name="spark" />}
      {SOURCES[source].short}
    </span>
  );

/** The same in full, with its code. */
export const SourceChip = ({ food: { source, externalId } }: SourceProps) =>
  source !== "manual" && (
    <span className={`${styles.srcbig} ${SOURCE_COLOUR[source]}`}>
      <Icon name={SOURCES[source].icon} />
      {SOURCES[source].name}
      {externalId && (
        <small>
          {source === "ciqual" && "code "}
          {externalId}
        </small>
      )}
    </span>
  );

type BarProps = { colour: string; share: string };

/** A thin bar under a figure. */
export const Bar = ({ colour, share }: BarProps) => (
  <span
    className={styles.mb}
    style={{ "--c": `var(--${colour})` } as CSSProperties}
    aria-hidden="true"
  >
    <i style={{ width: share }} />
  </span>
);
