import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import styles from "./List.module.css";
import type { Status } from "./list.ts";

export const STATUS: Record<
  Status,
  { label: string; icon: IconName; row: string }
> = {
  pending: { label: "Pending", icon: "time", row: styles.stPending! },
  bought: { label: "Purchased", icon: "check", row: styles.stBought! },
  home: { label: "At home", icon: "home", row: styles.stHome! },
};
