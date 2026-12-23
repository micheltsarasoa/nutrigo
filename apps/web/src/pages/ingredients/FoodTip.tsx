import type { CSSProperties } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { percent } from "../shared/day.ts";
import { placeTip } from "../shared/place-tip.ts";
import { plural } from "../shared/plural.ts";
import { MACROS } from "../shared/SplitBar.tsx";
import tip from "../shared/Tip.module.css";
import { useGrams } from "../shared/use-grams.ts";
import { CategoryChip } from "./bits.tsx";
import { macrosOf, type PantryFood } from "./pantry.ts";
import { splitOf } from "./triangle.ts";

type Props = {
  food: PantryFood;
  /** Its dot. */
  anchor: Element;
};

/** A dot of the triangle in detail, while it is pointed at. */
export function FoodTip({ food, anchor }: Props) {
  const number = useNumber();
  const grams = useGrams();
  const money = useEUR();
  const macros = macrosOf(food);
  const split = splitOf(food);
  const { recipes, costPer100g } = food;
  return (
    <div
      ref={(node) => {
        if (node) placeTip(node, anchor);
      }}
      popover="manual"
      role="tooltip"
      className={`${ui.page} ${tip.tip}`}
    >
      <div className={tip.tipHead}>
        <b>{food.name}</b>
        <CategoryChip category={food.category} isSmall />
      </div>
      <div className={tip.tipK}>
        <b>{number(Math.round(macros.kcal))}</b>
        <span>
          kcal per 100 g
          {food.isOff && ` · macros say ${number(Math.round(food.macroKcal))}`}
        </span>
      </div>
      {MACROS.map(({ key, name }) => (
        <div
          key={key}
          className={tip.tipM}
          style={{ "--c": `var(--${key})` } as CSSProperties}
        >
          <span>{name}</span>
          <i>
            <s style={{ width: percent(split[key], 1) }} />
          </i>
          <em>
            {grams(macros[key])} g · {percent(split[key], 1)}
          </em>
        </div>
      ))}
      <p className={tip.tipIns}>
        <Icon name="spark" />
        <span>
          {recipes.length
            ? `In ${plural(recipes.length, "recipe")}`
            : "In no recipe yet"}
          {costPer100g !== null &&
            ` · ${money(Math.round(costPer100g))} per 100 g`}
          . Click to open.
        </span>
      </p>
    </div>
  );
}
