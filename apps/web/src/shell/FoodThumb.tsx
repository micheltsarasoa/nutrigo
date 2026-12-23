import type { Category } from "@nutrigo/shared";
import { Icon } from "../design-system/atoms/Icon/index.ts";
import ui from "./ui.module.css";

const SIZES = { md: "", lg: ui.thumbLg, sm: ui.thumbSm, xs: ui.thumbXs };

type Props = {
  /** Null for a recipe. */
  category: Category | null;
  size?: keyof typeof SIZES;
};

/** The coloured tile in front of a food: one colour and icon per category. */
export const FoodThumb = ({ category, size = "md" }: Props) => (
  <span
    className={`${ui.thumb} ${SIZES[size]}`}
    data-cat={category ?? undefined}
    aria-hidden="true"
  >
    <Icon name={category ? `food-${category}` : "food-recipe"} />
  </span>
);
