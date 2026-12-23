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
  moon: [1.7, <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />],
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
  fridge: [
    1.8,
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="3" />
      <path d="M5 10h14M8.5 6v1.5m0 6V16M8 21.5v1m8-1v1" />
    </>,
  ],
  freezer: [
    1.8,
    <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-.8-.8-4M20 14l-4 .8.8 4M4 14l4 .8-.8 4M20 10l-4-.8.8-4" />,
  ],
  pantry: [1.8, <path d="M5 8v12h14V8M3.5 4h17v4h-17zM10 12h4" />],
  sliders: [
    1.8,
    <>
      <path d="M4 7h9M18 7h2M4 17h3M12 17h8" />
      <circle cx="15.5" cy="7" r="2.3" />
      <circle cx="9.5" cy="17" r="2.3" />
    </>,
  ],
  // Today, from design/proposals/today.html (#i-… and #c-…).
  more: [
    1.8,
    <>
      <circle cx="5.5" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.3" fill="currentColor" />
    </>,
  ],
  undo: [
    1.8,
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>,
  ],
  edit: [
    1.8,
    <>
      <path d="M4.5 19.5h4l10.3-10.3a2.1 2.1 0 0 0-3-3L5.5 16.5z" />
      <path d="m14 7.5 2.5 2.5" />
    </>,
  ],
  copy: [
    1.8,
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" />
      <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
    </>,
  ],
  move: [
    1.8,
    <>
      <path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />
    </>,
  ],
  trash: [
    1.8,
    <>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l.9 11.2A2 2 0 0 0 8.9 20h6.2a2 2 0 0 0 2-1.8L18 7M9 7V4.5h6V7" />
    </>,
  ],
  spark: [
    1.8,
    <>
      <path d="M12 3.5c.7 4.5 3 6.9 8.5 8.5-5.5 1.6-7.8 4-8.5 8.5-.7-4.5-3-6.9-8.5-8.5 5.5-1.6 7.8-4 8.5-8.5z" />
    </>,
  ],
  minus: [1.8, <path d="M5 12h14" />],
  close: [1.8, <path d="M6 6l12 12M18 6 6 18" />],
  repeat: [
    1.8,
    <>
      <path d="m17 3 3 3-3 3" />
      <path d="M4 12v-1a5 5 0 0 1 5-5h11" />
      <path d="m7 21-3-3 3-3" />
      <path d="M20 12v1a5 5 0 0 1-5 5H4" />
    </>,
  ],
  arrow: [
    1.8,
    <>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </>,
  ],
  breakfast: [
    1.8,
    <>
      <path d="M4 9.5h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3.5c0 1.2 1 1.6 1 2.8M12 3.5c0 1.2 1 1.6 1 2.8M3.5 21h13" />
    </>,
  ],
  lunch: [
    1.8,
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" />
    </>,
  ],
  snack: [
    1.8,
    <>
      <path d="M12 7.5c-1.6-1.3-5.2-1.5-6.6 1.2-1.5 2.9-.7 6.9 1.6 9.6 1.7 2 3.4 2.4 5 1.6 1.6.8 3.3.4 5-1.6 2.3-2.7 3.1-6.7 1.6-9.6-1.4-2.7-5-2.5-6.6-1.2z" />
      <path d="M12 7.5c0-2 1-3.5 3-4.3" />
    </>,
  ],
  dinner: [
    1.8,
    <>
      <path d="M19.5 14.2A7.8 7.8 0 0 1 9.8 4.5a7.8 7.8 0 1 0 9.7 9.7z" />
      <path d="M16 3.5v3M14.5 5h3" />
    </>,
  ],
  "food-grains": [
    1.8,
    <>
      <path d="M12 21.5V8.5" />
      <path d="M12 8.5C9.6 8.5 8 6.8 8 4.2c2.4 0 4 1.7 4 4.3zM12 8.5c2.4 0 4-1.7 4-4.3-2.4 0-4 1.7-4 4.3zM12 13.5c-2.4 0-4-1.7-4-4.3 2.4 0 4 1.7 4 4.3zM12 13.5c2.4 0 4-1.7 4-4.3-2.4 0-4 1.7-4 4.3zM12 18.5c-2.4 0-4-1.7-4-4.3 2.4 0 4 1.7 4 4.3zM12 18.5c2.4 0 4-1.7 4-4.3-2.4 0-4 1.7-4 4.3z" />
    </>,
  ],
  "food-veggies": [
    1.8,
    <>
      <path d="M14.5 9.5 5 19.5" />
      <path d="M14.5 9.5c-2-2-1.6-4.8.5-6 1.2 2.1-.5 4-.5 6zM14.5 9.5c2 2 4.8 1.6 6-.5-2.1-1.2-4 .5-6 .5z" />
      <path d="M14.5 9.5c1.7 1.7 1.7 4.2-.6 6.5L8 21.9 2.1 16l5.9-5.9c2.3-2.3 4.8-2.3 6.5-.6z" />
      <path d="M7.5 13.5 9 15M10.5 11.5l1.2 1.2" />
    </>,
  ],
  "food-protein": [
    1.8,
    <>
      <path d="M14.5 3.5a6 6 0 0 1 6 6c0 4-4.3 6.3-7.5 6.8l-2.6 2.6a2 2 0 1 1-2.8 2.1 2 2 0 1 1 2.1-2.8l2.6-2.6c.5-3.2 2.2-12.1 2.2-12.1z" />
      <path d="M14.5 3.5c-3.3 0-6 2.7-6 6 0 1.2.3 2.4.9 3.4" />
    </>,
  ],
  "food-fruits": [
    1.8,
    <>
      <path d="M12 8c-1.6-1.3-5.2-1.5-6.6 1.2-1.5 2.9-.7 6.9 1.6 9.6 1.7 2 3.4 2.4 5 1.6 1.6.8 3.3.4 5-1.6 2.3-2.7 3.1-6.7 1.6-9.6C17.2 6.5 13.6 6.7 12 8z" />
      <path d="M12 8c0-2 .8-3.6 2.5-4.5" />
      <path d="M12.5 5.5c1.6-1.6 3.6-1.8 5-1-1 1.6-3 2-5 1z" />
    </>,
  ],
  "food-dairy": [
    1.8,
    <>
      <path d="M8.5 3h7M9.5 3v3.2L7.5 9.5v10a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-10l-2-3.3V3" />
      <path d="M7.5 13.5c1.5-.9 3-.9 4.5 0s3 .9 4.5 0" />
    </>,
  ],
  "food-others": [
    1.8,
    <>
      <path d="M12 3.5c3 3.7 5.5 6.9 5.5 10.2a5.5 5.5 0 0 1-11 0C6.5 10.4 9 7.2 12 3.5z" />
      <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
    </>,
  ],
  "food-recipe": [
    1.8,
    <>
      <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" />
      <path d="M9 7.5c0-1.2 1-1.6 1-2.8M13.5 7.5c0-1.2 1-1.6 1-2.8M8 21h8" />
    </>,
  ],
  // Meal plan, from design/proposals/plan.html.
  bolt: [1.8, <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />],
  compact: [1.8, <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />],
  pot: [
    1.8,
    <path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM2.5 10h19M9 6.5c0-1.2 1-1.6 1-2.8M14 6.5c0-1.2 1-1.6 1-2.8" />,
  ],
  merge: [1.8, <path d="M6 4v5a5 5 0 0 0 5 5h7M15 11l3 3-3 3M6 20v-4" />],
  drop: [1.8, <path d="M12 4v11M7 10l5 5 5-5M4.5 19.5h15" />],
  // Groceries, from design/proposals/groceries.html.
  euro: [
    1.8,
    <>
      <path d="M17.5 6.6a6.5 6.5 0 1 0 0 10.8" />
      <path d="M4.5 10.5h9M4.5 13.5h9" />
    </>,
  ],
  cloud: [
    1.8,
    <>
      <path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 18.5z" />
    </>,
  ],
  scissors: [
    1.8,
    <>
      <circle cx="6.5" cy="7" r="2.6" />
      <circle cx="6.5" cy="17" r="2.6" />
      <path d="M8.6 8.6 20 18M8.6 15.4 20 6" />
    </>,
  ],
  receipt: [
    1.8,
    <>
      <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z" />
      <path d="M9 8h6M9 11.5h6M9 15h3.5" />
    </>,
  ],
  list: [
    1.8,
    <>
      <path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20" />
      <rect x="3.5" y="5" width="3" height="3" rx="1" />
      <rect x="3.5" y="10.5" width="3" height="3" rx="1" />
      <rect x="3.5" y="16" width="3" height="3" rx="1" />
    </>,
  ],
  blank: [
    1.8,
    <>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
    </>,
  ],
  store: [
    1.8,
    <>
      <path d="M4 9.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V9.5" />
      <path d="M3 9.5 5 4h14l2 5.5a2.5 2.5 0 0 1-4.5 1.3 2.5 2.5 0 0 1-4.5 0 2.5 2.5 0 0 1-4.5 0A2.5 2.5 0 0 1 3 9.5z" />
      <path d="M10 20.5v-5h4v5" />
    </>,
  ],
  home: [
    1.8,
    <>
      <path d="M4 11 12 4.5l8 6.5" />
      <path d="M6 9.5V19a1 1 0 0 0 1 1h3.5v-5h3v5H17a1 1 0 0 0 1-1V9.5" />
    </>,
  ],
  alert: [
    1.8,
    <>
      <path d="M12 4 2.8 19.5h18.4z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </>,
  ],
  select: [
    1.8,
    <>
      <rect x="4" y="4" width="16" height="16" rx="4.5" />
      <path d="m8.5 12.2 2.4 2.4 4.6-5" />
    </>,
  ],
  sort: [
    1.8,
    <>
      <path d="M7 4.5v15M3.8 16.3 7 19.5l3.2-3.2M13.5 6.5h7M13.5 11.5h5M13.5 16.5h3" />
    </>,
  ],
  scale: [
    1.8,
    <>
      <path d="M4.5 8.5h15l-1.3 10a2 2 0 0 1-2 1.7H7.8a2 2 0 0 1-2-1.7z" />
      <path d="M9 8.5a3 3 0 0 1 6 0M12 13v3" />
    </>,
  ],
  chart: [
    1.8,
    <>
      <path d="M4 20h16" />
      <rect x="6" y="11" width="3" height="6.5" rx="1" />
      <rect x="11" y="6.5" width="3" height="11" rx="1" />
      <rect x="16" y="9" width="3" height="8.5" rx="1" />
    </>,
  ],
  table: [
    1.8,
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M3.5 14.5h17M10 9.5v10" />
    </>,
  ],
  // Recipes, from design/proposals/recipes.html.
  heart: [
    1.8,
    <>
      <path d="M12 20s-7.5-4.6-7.5-10.3A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" />
    </>,
  ],
  star: [
    1.8,
    <>
      <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
    </>,
  ],
  grid: [
    1.8,
    <>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" />
      <rect x="13" y="13" width="7" height="7" rx="2" />
    </>,
  ],
  chef: [
    1.8,
    <>
      <path d="M7 14.5V20h10v-5.5" />
      <path d="M7 14.5a3.8 3.8 0 0 1-.7-7.6 5 5 0 0 1 9.4-1 3.8 3.8 0 0 1 1.3 8.6" />
      <path d="M7 17h10" />
    </>,
  ],
  level: [
    1.8,
    <>
      <path d="M5.5 19v-4.5M12 19V10M18.5 19V5" />
    </>,
  ],
  clock: [
    1.8,
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>,
  ],
  flame: [
    1.8,
    <>
      <path d="M12 21a6 6 0 0 0 6-6c0-4-3.5-6-3.5-10-2.5 1.5-4 4-4 6.5C9.5 10 8.7 9 8.5 7.5 7 9 6 11.2 6 15a6 6 0 0 0 6 6z" />
    </>,
  ],
  health: [
    1.8,
    <>
      <path d="M12 3.5 5 6.2v5.4c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6.2z" />
      <path d="M9 12h6M12 9v6" />
    </>,
  ],
  tool: [
    1.8,
    <>
      <path d="M6 3.5v6a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2v-6M8 11.5v9M16.5 20.5V3.5c-2 1-3 3.5-3 6.5v3h3" />
    </>,
  ],
  grip: [
    1.8,
    <g fill="currentColor" stroke="none">
      <circle cx="9" cy="6" r="1.6" />
      <circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" />
      <circle cx="15" cy="18" r="1.6" />
    </g>,
  ],
  open: [
    1.8,
    <>
      <path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 4 18.5v-10A1.5 1.5 0 0 1 5.5 7H10" />
    </>,
  ],
  directions: [
    1.8,
    <>
      <path d="M10 6.5h10M10 12h10M10 17.5h10" />
      <path d="M4 5.6 5.6 4.5V9M3.8 14c.5-1.1 2.8-1 2.8.4 0 1.2-2.8 1.5-2.8 3.3h2.9" />
    </>,
  ],
  // Ingredients, from design/proposals/ingredients.html.
  import: [
    1.8,
    <path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4 15.5v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2" />,
  ],
  barcode: [
    1.8,
    <path d="M3.5 6.5v11M6.5 6.5v11M9.5 6.5v11M13 6.5v11M15.5 6.5v11M18 6.5v11M20.5 6.5v11" />,
  ],
  compare: [
    1.8,
    <>
      <rect x="3.5" y="4" width="7" height="16" rx="2" />
      <rect x="13.5" y="4" width="7" height="16" rx="2" />
      <path d="M6 15.5h2M6 12h2M16 15.5h2M16 9h2" />
    </>,
  ],
  columns: [
    1.8,
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M9.5 4.5v15M14.5 4.5v15" />
    </>,
  ],
  rows: [1.8, <path d="M4 5.5h16M4 9.8h16M4 14.2h16M4 18.5h16" />],
  "large-rows": [
    1.8,
    <>
      <rect x="4" y="4.5" width="16" height="6.5" rx="2" />
      <rect x="4" y="13" width="16" height="6.5" rx="2" />
    </>,
  ],
  database: [
    1.8,
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
      <path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" />
    </>,
  ],
  swap: [1.8, <path d="M7 4 4 7l3 3M4 7h13M17 14l3 3-3 3M20 17H7" />],
  run: [
    1.8,
    <>
      <circle cx="14.5" cy="4.8" r="1.8" />
      <path d="m8 21 3-6 3 2.5V21M6 11.5l3-3.5 4 1 2.5 3.5h3" />
      <path d="m11 15-2-3" />
    </>,
  ],
  weight: [
    1.8,
    <>
      <path d="M6.6 8.5h10.8l2.1 11.2a1 1 0 0 1-1 1.3H5.5a1 1 0 0 1-1-1.3z" />
      <circle cx="12" cy="5.5" r="2.4" />
    </>,
  ],
  history: [
    1.8,
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4.5v3.8h3.8M12 8v4.3l2.8 1.8" />
    </>,
  ],
  balance: [
    1.8,
    <>
      <path d="M12 4v16M7 20h10M5 7h14" />
      <path d="M5 7 2.5 13a2.6 2.6 0 0 0 5 0zM19 7l-2.5 6a2.6 2.6 0 0 0 5 0z" />
    </>,
  ],
  globe: [
    1.8,
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z" />
    </>,
  ],
  lock: [
    1.8,
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>,
  ],
  percent: [
    1.8,
    <>
      <path d="M18.5 5.5 5.5 18.5" />
      <circle cx="7.5" cy="7.5" r="2.4" />
      <circle cx="16.5" cy="16.5" r="2.4" />
    </>,
  ],
  eye: [
    1.8,
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>,
  ],
  leaf: [
    1.8,
    <>
      <path d="M5 19c0-8.3 5.2-14 14-14 0 9-5.8 14-14 14z" />
      <path d="M5 19l7.5-7.5" />
    </>,
  ],
  offline: [
    1.8,
    <>
      <path d="M3 3l18 18" />
      <path d="M8.5 16.2a5 5 0 0 1 7 0M5.3 12.9a9.5 9.5 0 0 1 4.2-2.3M14.6 10.7a9.5 9.5 0 0 1 4.1 2.2M2 9.5a14 14 0 0 1 4-2.6M10.5 5.6a14 14 0 0 1 11.5 3.9" />
      <circle cx="12" cy="19.5" r=".8" fill="currentColor" />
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
