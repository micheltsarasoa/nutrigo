import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { shortDate, weekday } from "../shared/dates.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { Marked } from "../shared/Marked.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import { SplitBar } from "../shared/SplitBar.tsx";
import { HealthRing, MacroLine, MealTags } from "./bits.tsx";
import bits from "./bits.module.css";
import {
  ago,
  duration,
  eaten,
  type LibraryRecipe,
  matchedFood,
  planned,
  TAGS,
  when,
} from "./library.ts";
import styles from "./RecipeCard.module.css";

export type CardProps = {
  recipe: LibraryRecipe;
  /** Its place in the list: the cards appear one after the other. */
  index: number;
  today: string;
  query: string;
  /** Null when the cards can't be selected. */
  selected: boolean | null;
  menu: MenuItem[];
  /** Its dish on the map is pointed at. */
  isLit: boolean;
  onOpen: () => void;
  onSelect: (range: boolean) => void;
  onFavourite: () => void;
  onPoint: (isOn: boolean) => void;
  onKey: (event: KeyboardEvent) => void;
};

/** A recipe in the library: a card in the grid, or a row in the list. */
export function RecipeCard({
  isRow,
  ...props
}: CardProps & { isRow: boolean }) {
  const { recipe, index, selected } = props;
  const isSelecting = selected !== null;
  const favourite = recipe.favourite ?? false;
  return (
    <li
      className={`${styles.rc} ${isRow ? styles.rr : ""} ${MEAL_COLOUR[recipe.mealTypes[0]!]} ${isSelecting ? styles.isSelect : ""} ${selected ? styles.isSel : ""} ${props.isLit ? styles.isHl : ""}`}
      style={{ "--i": index } as CSSProperties}
      onPointerEnter={() => props.onPoint(true)}
      onPointerLeave={() => props.onPoint(false)}
      onFocus={() => props.onPoint(true)}
      onBlur={() => props.onPoint(false)}
      onKeyDown={props.onKey}
    >
      <button
        type="button"
        className={`${styles.rcOpen} ${isRow ? styles.rrOpen : ""}`}
        aria-pressed={selected ?? undefined}
        data-card={recipe.id}
        onClick={(event: MouseEvent) =>
          isSelecting ? props.onSelect(event.shiftKey) : props.onOpen()
        }
      >
        <Label {...props} />
        <span className={styles.look} aria-hidden="true">
          {isRow ? <Row {...props} /> : <Card {...props} />}
        </span>
      </button>
      {!isRow && <Badge {...props} />}
      <span className={styles.rcCheck} aria-hidden="true">
        <Icon name="check" />
      </span>
      <button
        type="button"
        className={styles.rcFav}
        aria-pressed={favourite}
        aria-label={`Favourite ${recipe.name}`}
        onClick={props.onFavourite}
      >
        <Icon name="heart" />
      </button>
      <MenuButton
        className={styles.rcMore}
        label={`Actions for ${recipe.name}`}
        title={recipe.name}
        items={props.menu}
      >
        <Icon name="more" />
      </MenuButton>
    </li>
  );
}

/** The card read aloud, in one sentence. */
function Label({ recipe, today }: CardProps) {
  const number = useNumber();
  const { kcal, protein } = nutritionOf(recipe);
  const next = planned(recipe.uses).map((entry) => when(entry, today));
  const text = [
    `${recipe.name}. ${number(Math.round(kcal))} kcal and ${number(Math.round(protein))} g protein per serving`,
    timeOf(recipe),
    `health ${recipe.healthScore} of 10`,
    ...(recipe.favourite ? ["favourite"] : []),
    ...(next.length ? [`planned ${next.join(", ")}`] : []),
  ].join(", ");
  return <span className={ui.srOnly}>{text}</span>;
}

const nutritionOf = (recipe: LibraryRecipe) => ({
  kcal: recipe.kcalPerServing,
  carbs: recipe.carbsPerServing ?? 0,
  protein: recipe.proteinPerServing ?? 0,
  fat: recipe.fatPerServing ?? 0,
});
const timeOf = ({ totalMin }: LibraryRecipe) =>
  totalMin === null ? "–" : duration(totalMin);

function Card({ recipe, query }: CardProps) {
  const number = useNumber();
  const nutrition = nutritionOf(recipe);
  const food = matchedFood(recipe, query);
  return (
    <>
      <span className={styles.rcArt}>
        <Picture recipe={recipe} />
        <span className={styles.rcTime}>
          <Icon name="clock" />
          {timeOf(recipe)}
        </span>
        <HealthRing score={recipe.healthScore} />
      </span>
      <span className={styles.rcBody}>
        <span className={styles.rcName}>
          <Marked text={recipe.name} word={firstWord(query)} />
        </span>
        {food && (
          <span className={styles.rcMatch}>
            <Icon name="ingredients" />
            with {food}
          </span>
        )}
        <span className={styles.rcStats}>
          <span>
            <b>{number(Math.round(nutrition.kcal))}</b> kcal
          </span>
          <span className={styles.p}>
            <b>{number(Math.round(nutrition.protein))} g</b> protein
          </span>
        </span>
        <SplitBar nutrition={nutrition} />
        <MacroLine nutrition={nutrition} />
        <Tags recipe={recipe} />
      </span>
    </>
  );
}

function Row({ recipe, query, today }: CardProps) {
  const number = useNumber();
  const nutrition = nutritionOf(recipe);
  const food = matchedFood(recipe, query);
  const [next, ...others] = planned(recipe.uses);
  const cooked = recipe.lastCooked;
  return (
    <>
      <span className={styles.rrArt}>
        <Picture recipe={recipe} />
      </span>
      <span className={styles.rrName}>
        <b>
          <Marked text={recipe.name} word={firstWord(query)} />
        </b>
        {food ? (
          <small className={styles.isMatch}>with {food}</small>
        ) : (
          <small>{recipe.description}</small>
        )}
      </span>
      <Tags recipe={recipe} className={styles.rrMeals} />
      <span className={styles.rrK}>
        <b>{number(Math.round(nutrition.kcal))}</b> kcal
      </span>
      <span className={styles.rrMac}>
        <SplitBar nutrition={nutrition} />
        <MacroLine nutrition={nutrition} />
      </span>
      <span className={styles.rrT}>{timeOf(recipe)}</span>
      <span className={styles.rrHs}>
        <HealthRing score={recipe.healthScore} className={styles.hs} />
      </span>
      <span className={styles.rrWhen}>
        <b>{next ? when(next, today) : cooked ? shortDate(cooked) : "–"}</b>
        {next
          ? `planned${others.length ? ` · +${others.length}` : ""}`
          : cooked
            ? ago(cooked, today)
            : "Not cooked yet"}
      </span>
    </>
  );
}

const firstWord = (query: string) => query.trim().split(/\s+/)[0]!;

/** The photo, or the drawing. */
const Picture = ({ recipe }: { recipe: LibraryRecipe }) =>
  recipe.photoPath ? (
    <img className={styles.photo} src={recipe.photoPath} alt="" />
  ) : (
    <DishDrawing drawing={recipe.drawing} meal={recipe.mealTypes[0]!} />
  );

const TAG_ICONS = [
  { key: "protein", icon: "food-protein", className: styles.tHp },
  { key: "veggie", icon: "ingredients", className: styles.tVeg },
  { key: "quick", icon: "bolt", className: styles.tQuick },
] as const;

/** Its meal types, then a small icon for each quick filter it passes. */
const Tags = ({
  recipe,
  className = "",
}: {
  recipe: LibraryRecipe;
  className?: string;
}) => (
  <span className={`${bits.tagrow} ${className}`}>
    <MealTags meals={recipe.mealTypes} />
    {TAG_ICONS.filter(({ key }) => TAGS[key].has(recipe)).map(
      ({ key, icon, className }) => (
        <span
          key={key}
          className={`${styles.ttag} ${className}`}
          title={TAGS[key].name}
        >
          <Icon name={icon} />
        </span>
      ),
    )}
  </span>
);

/** On the picture: when it is planned this week, or when it was eaten. */
function Badge({ recipe: { uses }, today }: CardProps) {
  const next = planned(uses);
  const last = eaten(uses).at(-1);
  if (!uses.length) return null;
  return (
    <span className={styles.rcBadges}>
      {next[0] ? (
        <span className={`${styles.rcPill} ${styles.isPlan}`}>
          <Icon name="calendar" />
          {next.length > 1 && `×${next.length} · `}
          {when(next[0], today)}
        </span>
      ) : (
        <span className={`${styles.rcPill} ${styles.isEaten}`}>
          <Icon name="check" />
          Eaten {last!.date === today ? "today" : weekday(last!.date)}
        </span>
      )}
    </span>
  );
}
