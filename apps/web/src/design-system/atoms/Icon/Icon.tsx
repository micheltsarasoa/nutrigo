import type { ReactNode } from "react";
import styles from "./Icon.module.css";

// Drawn from docs/design-system/index.html §06: 24 grid, round strokes, stroke width per icon as designed.
const ICONS = {
  dashboard: [
    1.9,
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>,
  ],
  calendar: [
    1.9,
    <>
      <rect x="3" y="4.5" width="18" height="16" rx="3" />
      <path d="M8 3v3M16 3v3M3 10h18" />
    </>,
  ],
  menu: [
    1.9,
    <>
      <path d="M5 3v7a2 2 0 0 0 4 0V3M7 10v11M15 3c-1.5 2-1.5 5 0 6.5V21" />
      <path d="M19 3v18" />
    </>,
  ],
  diary: [
    1.9,
    <>
      <rect x="4" y="3" width="16" height="18" rx="3" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>,
  ],
  items: [
    2,
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>,
  ],
  kcal: [2, <path d="M12 3s5 4.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5" />],
  carbs: [
    2,
    <>
      <path d="M5 9h14l-1.5 10h-11z" />
      <path d="M9 9V6h6v3" />
    </>,
  ],
  protein: [
    2,
    <>
      <path d="M14 4l6 6-9 9H5v-6z" />
      <path d="M9 15l3-3" />
    </>,
  ],
  fat: [2, <path d="M12 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z" />],
  cost: [
    2,
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.8 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5v11" />
    </>,
  ],
  search: [
    2,
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </>,
  ],
  sun: [
    1.7,
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
    </>,
  ],
  moon: [
    1.7,
    <path d="M20.5 15.4A8.5 8.5 0 0 1 8.6 3.5a8.6 8.6 0 1 0 11.9 11.9Z" />,
  ],
  system: [
    1.7,
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
    </>,
  ],
  filter: [2, <path d="M3 5h18l-7 8v6l-4-2v-4z" />],
  add: [2.4, <path d="M12 5v14M5 12h14" />],
  check: [3.2, <path d="M5 13l4 4 10-10" />],
  time: [
    2,
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>,
  ],
  difficulty: [2, <path d="M5 20V12M10 20V6M15 20v-5M20 20V9" />],
  "health-score": [2, <path d="M3 12h4l2-4 3 8 2.5-5 1.5 3h5" />],
  steps: [2, <path d="M4 7h16M4 12h16M4 17h10" />],
  prev: [2.4, <path d="M15 6l-6 6 6 6" />],
  next: [2.4, <path d="M9 6l6 6-6 6" />],
  chevron: [2.2, <path d="M6 9l6 6 6-6" />],
  // Not in the export: drawn for the Settings entry (SPEC-008, owner 2026-09-25).
  settings: [
    1.9,
    <>
      <path
        d="M19.2 13.0L21.3 14.1L20.0 17.1L17.8 16.4L16.4 17.8L17.1 20.0L14.1 21.3L13.0 19.2L11.0 19.2L9.9 21.3L6.9 20.0L7.6 17.8L6.2 16.4L4.0 17.1L2.7 14.1L4.8 13.0L4.8 11.0L2.7 9.9L4.0 6.9L6.2 7.6L7.6 6.2L6.9 4.0L9.9 2.7L11.0 4.8L13.0 4.8L14.1 2.7L17.1 4.0L16.4 6.2L17.8 7.6L20.0 6.9L21.3 9.9L19.2 11.0Z"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" />
    </>,
  ],
  // Recipe Details .meta-row: Prep Time and Cook Time (#130).
  prep: [2, <path d="M14 4l6 6-9 9H5v-6z" />],
  cook: [
    2,
    <path d="M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM8 10V7M16 10V7" />,
  ],
  // The sidebar, from design/proposals/ (#i-today, #i-plan, …).
  today: [
    1.8,
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 1 8.2 6.3" />
      <circle cx="12" cy="12" r="2.6" />
    </>,
  ],
  plan: [
    1.8,
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />
    </>,
  ],
  recipes: [
    1.8,
    <path d="M5 5.5A2 2 0 0 1 7 3.5h11.5v14H7a2 2 0 0 0-2 2zM5 19.5a2 2 0 0 0 2 2h11.5v-4M9 8h6M9 11h4" />,
  ],
  ingredients: [
    1.8,
    <path d="M5 19c0-8.3 5.2-14 14-14 0 9-5.8 14-14 14zM5 19l7.5-7.5" />,
  ],
  groceries: [
    1.8,
    <path d="M3.5 9h17l-1.7 9.3a2 2 0 0 1-2 1.7H7.2a2 2 0 0 1-2-1.7zM8.5 9 11 4M15.5 9 13 4M9.5 13v3M14.5 13v3" />,
  ],
  sliders: [
    1.8,
    <>
      <path d="M4 7h9M18 7h2M4 17h3M12 17h8" />
      <circle cx="15.5" cy="7" r="2.3" />
      <circle cx="9.5" cy="17" r="2.3" />
    </>,
  ],
} satisfies Record<string, [number, ReactNode]>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

type Props = {
  name: IconName;
  size?: "xs" | "sm" | "md" | "lg";
  /** Give a label only when the icon carries meaning on its own; otherwise it's decorative. */
  label?: string;
};

export function Icon({ name, size = "md", label }: Props) {
  const [strokeWidth, shape] = ICONS[name];
  return (
    <svg
      className={`${styles.icon} ${styles[size]}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      focusable="false"
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      {shape}
    </svg>
  );
}
