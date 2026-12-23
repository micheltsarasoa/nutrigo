import {
  inRecipeSweetSpot,
  RECIPE_SWEET_SPOT,
  type RecipeSummary,
  type Targets,
} from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { percent } from "../shared/day.ts";
import tip from "../shared/Tip.module.css";
import { TipMacros } from "../shared/Tip.tsx";
import { proteinShare } from "./library.ts";
import { useGrams } from "../shared/use-grams.ts";

type Props = {
  recipe: RecipeSummary;
  /** The dish on the map. */
  anchor: Element;
  targets: Targets | null | undefined;
};

/** A dish of the map in detail, under it while it is pointed at. */
export function DishTip({ recipe, anchor, targets }: Props) {
  const number = useNumber();
  const grams = useGrams();
  const share = proteinShare(recipe);
  const kcal = recipe.kcalPerServing;
  const protein = recipe.proteinPerServing ?? 0;
  return (
    <div
      ref={(node) => {
        if (!node) return;
        node.showPopover?.();
        place(node, anchor.getBoundingClientRect());
      }}
      popover="manual"
      role="tooltip"
      className={`${ui.page} ${tip.tip}`}
    >
      <div className={tip.tipHead}>
        <b>{recipe.name}</b>
        {share >= 0.25 && (
          <span className={`${ui.pill} ${ui.pillNext}`}>High protein</span>
        )}
      </div>
      <div className={tip.tipK}>
        <b>{number(Math.round(kcal))}</b>
        <span>
          kcal · {number(Math.round(protein))} g protein · {percent(share, 1)}{" "}
          of energy
        </span>
      </div>
      <TipMacros
        nutrition={{
          kcal,
          protein,
          carbs: recipe.carbsPerServing ?? 0,
          fat: recipe.fatPerServing ?? 0,
        }}
        targets={targets}
        text={(value, goal) =>
          `${grams(value)} g${goal ? ` · ${percent(value, goal)}` : ""}`
        }
      />
      <p className={tip.tipIns}>
        <Icon name="spark" />
        <span>{comment(kcal, protein, share)} Click to open.</span>
      </p>
    </div>
  );
}

function comment(kcal: number, protein: number, share: number) {
  if (inRecipeSweetSpot(kcal, protein))
    return "In the sweet spot: +3 on the health score.";
  if (share < 0.15)
    return "Light on protein. Pair it with skyr, an egg or some fish.";
  if (kcal > RECIPE_SWEET_SPOT.maxKcal)
    return "A big plate: one serving is a third of the day.";
  if (kcal < RECIPE_SWEET_SPOT.minKcal)
    return "Light: room for a side or a second serving.";
  return "Close to the sweet spot.";
}

/** Under the dish, or above it when there is no room. CSS can't anchor to a part of a drawing. */
function place(node: HTMLElement, dish: DOMRect) {
  const { offsetWidth: width, offsetHeight: height } = node;
  const left = dish.x + dish.width / 2 - width / 2;
  const under = dish.bottom + 10;
  const fits = under + height <= innerHeight - 8;
  node.style.left = `${Math.min(Math.max(left, 8), innerWidth - width - 8)}px`;
  node.style.top = `${fits ? under : Math.max(8, dish.top - height - 10)}px`;
}
