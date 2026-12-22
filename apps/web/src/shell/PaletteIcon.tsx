import { Icon, type IconName } from "../design-system/atoms/Icon/index.ts";
import styles from "./Palette.module.css";

/** The grey tile in front of a command. */
export const PaletteIcon = ({ name }: { name: IconName }) => (
  <span className={styles.palIc} aria-hidden="true">
    <Icon name={name} />
  </span>
);
