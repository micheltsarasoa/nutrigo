import type { ReactNode } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import type { Command } from "../../shell/palette-commands.ts";
import { PaletteIcon } from "../../shell/PaletteIcon.tsx";
import ui from "../../shell/ui.module.css";
import { amountText, type Food, kcalPer } from "./foods.ts";
import { Marked } from "./Marked.tsx";
import { SourceTag } from "./SourceTag.tsx";

type FoodCommand = {
  food: Food;
  group: string;
  /** The searched word, shown in green. */
  word: string;
  number: (n: number) => string;
  thumb?: ReactNode;
  run: () => void;
};

/** A food in the command palette. */
export const foodCommand = ({
  food,
  group,
  word,
  number,
  thumb = <FoodThumb category={food.category} size="sm" />,
  run,
}: FoodCommand): Command => ({
  id: food.key,
  group,
  mark: thumb,
  label: <Marked text={food.name} word={word} />,
  detail: `${kcalPer(food, number)} · usually ${amountText(food, food.usual, number)}`,
  end: <SourceTag food={food} />,
  run,
});

export type Action = {
  label: string;
  detail?: string;
  icon: IconName;
  shortcut?: string;
  run: () => void;
};

/** The page's actions whose name has `term`. */
export const actionCommands = (actions: Action[], term: string): Command[] =>
  actions
    .filter(({ label }) => fold(label).includes(term))
    .map(({ label, detail, icon, shortcut, run }) => ({
      id: label,
      group: "Actions",
      mark: <PaletteIcon name={icon} />,
      label,
      detail,
      end: shortcut && <kbd className={ui.kbd}>{shortcut}</kbd>,
      run,
    }));
