import type { IconName } from "../design-system/atoms/Icon/index.ts";

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  /** Shown in the sidebar on this page. List a shortcut only once it works. */
  shortcuts: { keys: string[]; label: string }[];
};

export const NAV: readonly NavItem[] = [
  {
    href: "/",
    label: "Today",
    icon: "today",
    shortcuts: [
      { keys: ["N"], label: "Add food" },
      { keys: ["[", "]"], label: "Previous / next day" },
      { keys: ["T"], label: "Back to today" },
    ],
  },
  {
    href: "/plan",
    label: "Meal plan",
    icon: "plan",
    shortcuts: [
      { keys: ["N"], label: "Add meal" },
      { keys: ["[", "]"], label: "Previous / next week" },
      { keys: ["T"], label: "This week" },
      { keys: ["R"], label: "Recipe drawer" },
      { keys: ["Alt"], label: "+ drag to copy" },
    ],
  },
  {
    href: "/recipes",
    label: "Recipes",
    icon: "recipes",
    shortcuts: [
      { keys: ["/"], label: "Search the library" },
      { keys: ["N"], label: "New recipe" },
      { keys: ["G"], label: "Grid or list" },
      { keys: ["S"], label: "Select recipes" },
    ],
  },
  {
    href: "/ingredients",
    label: "Ingredients",
    icon: "ingredients",
    shortcuts: [
      { keys: ["/"], label: "Search the table" },
      { keys: ["N"], label: "New ingredient" },
      { keys: ["I"], label: "Import" },
    ],
  },
  {
    href: "/fridge",
    label: "Fridge",
    icon: "fridge",
    shortcuts: [
      { keys: ["/"], label: "Search ingredients" },
      { keys: ["A"], label: "Add to stock" },
      { keys: ["[", "]"], label: "Change week" },
    ],
  },
  {
    href: "/groceries",
    label: "Groceries",
    icon: "groceries",
    shortcuts: [
      { keys: ["A"], label: "Add an item" },
      { keys: ["R"], label: "Regenerate" },
      { keys: ["S"], label: "Store mode" },
    ],
  },
  {
    href: "/targets",
    label: "Settings",
    icon: "sliders",
    shortcuts: [
      { keys: ["T"], label: "Edit the targets" },
      { keys: ["Ctrl S"], label: "Save the targets" },
      { keys: ["S"], label: "Settings" },
    ],
  },
];
