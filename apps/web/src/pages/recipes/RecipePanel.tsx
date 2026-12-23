import {
  type Ingredient,
  type RecipeDetail,
  type RecipeInput,
  type Targets,
  toGrams,
} from "@nutrigo/shared";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { percent, MEAL_NAMES } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { MealTags } from "./bits.tsx";
import bits from "./bits.module.css";
import {
  ago,
  DIFFICULTY,
  duration,
  eaten,
  type LibraryRecipe,
  planned,
  TAGS,
  when,
} from "./library.ts";
import { PanelNutrition } from "./PanelNutrition.tsx";
import styles from "./RecipePanel.module.css";
import { Section } from "./Section.tsx";
import { useGrams } from "./use-grams.ts";

type Props = {
  /** Null while it loads. */
  recipe: RecipeDetail | null;
  /** What the library knows about it. Null for a deleted recipe. */
  own: LibraryRecipe | null;
  /** Its place in the list behind: 3 of 25. */
  place: { at: number; of: number } | null;
  isFiltered: boolean;
  today: string;
  foods: Ingredient[];
  targets: Targets | null | undefined;
  /** Shown instead of the recipe: loading, an error, not found. */
  message: ReactNode;
  /** The other actions, behind the three dots. */
  menu: MenuItem[];
  onMove: (step: 1 | -1) => void;
  onClose: () => void;
  onEdit: () => void;
  onPlan: () => void;
  onFavourite: () => void;
  onRate: (rating: number) => void;
  onDuplicate: () => void;
  onCooked: () => void;
  onDelete: () => void;
  /** The steps ticked: they last until the page is left. */
  stepsDone: ReadonlySet<number>;
  onSteps: (done: ReadonlySet<number>) => void;
  /** The messages: the panel stands above the rest of the page. */
  children: ReactNode;
};

/** `#sheet` of the prototype: a recipe, over the library. Open while it is rendered. */
export function RecipePanel(props: Props) {
  const { recipe, own, place, onMove, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  // A layout effect: see Dialog.
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const alone = !place || place.of < 2;
  const favourite = own?.favourite ?? false;
  const canChange = recipe !== null && !recipe.archivedAt;
  return (
    <dialog
      ref={dialog}
      className={`${ui.page} ${styles.sheet}`}
      aria-label={recipe?.name ?? "Recipe"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
    >
      <div className={styles.sh}>
        <div className={styles.shBar}>
          <BarIcon
            label="Previous recipe"
            icon="prev"
            aria-keyshortcuts="ArrowLeft"
            disabled={alone}
            onClick={() => onMove(-1)}
          />
          <BarIcon
            label="Next recipe"
            icon="next"
            aria-keyshortcuts="ArrowRight"
            disabled={alone}
            onClick={() => onMove(1)}
          />
          {place && (
            <span className={styles.shPos}>
              {place.at} / {place.of}
            </span>
          )}
          <span className={styles.shCrumb}>
            Recipes{props.isFiltered && " · filtered"}
            {own &&
              ` › ${own.mealTypes.map((meal) => MEAL_NAMES[meal]).join(", ")}`}
          </span>
          {canChange && (
            <>
              <BarIcon
                label="Favourite"
                icon="heart"
                aria-pressed={favourite}
                aria-keyshortcuts="F"
                onClick={props.onFavourite}
              />
              <BarIcon
                label="Edit recipe"
                icon="edit"
                aria-keyshortcuts="E"
                onClick={props.onEdit}
              />
              <MenuButton
                className={ui.iconBtn}
                label="More actions"
                title={recipe.name}
                items={props.menu}
              >
                <Icon name="more" />
              </MenuButton>
            </>
          )}
          <BarIcon label="Close" icon="close" onClick={onClose} />
        </div>
        <div className={styles.shScroll}>
          {recipe ? (
            <Body
              key={`${recipe.id}-${recipe.servings}`}
              {...props}
              recipe={recipe}
            />
          ) : (
            <div className={styles.shMessage}>{props.message}</div>
          )}
        </div>
      </div>
      {props.children}
    </dialog>
  );
}

type BarIconProps = {
  label: string;
  icon: IconName;
  disabled?: boolean;
  "aria-pressed"?: boolean;
  "aria-keyshortcuts"?: string;
  onClick: () => void;
};

const BarIcon = ({ label, icon, ...button }: BarIconProps) => (
  <button
    type="button"
    className={`${ui.iconBtn} ${styles.iconBtn}`}
    aria-label={label}
    title={label}
    {...button}
  >
    <Icon name={icon} />
  </button>
);

type BodyProps = Props & { recipe: RecipeDetail };

function Body({ recipe, own, today, foods, targets, ...on }: BodyProps) {
  const [servings, setServings] = useState(recipe.servings);
  const lines = linesOf(recipe, foods);
  return (
    <div className={styles.shWrap}>
      <Head recipe={recipe} own={own} today={today} {...on} />
      <Facts recipe={recipe} />
      {own && own.uses.length > 0 && <ThisWeek own={own} today={today} />}
      <div className={styles.shGrid}>
        <div className={styles.shMain}>
          <Ingredients
            recipe={recipe}
            lines={lines}
            servings={servings}
            onServings={setServings}
          />
          <Directions
            steps={recipe.steps}
            done={on.stepsDone}
            onDone={on.onSteps}
          />
          <div className={styles.shTwo}>
            <Section title="Tools">
              {recipe.tools.length ? (
                <div className={styles.tools}>
                  {recipe.tools.map(({ name }) => (
                    <span key={name} className={styles.tool}>
                      <Icon name="tool" />
                      {name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className={styles.muted}>Nothing special.</p>
              )}
            </Section>
            <Section title="Notes">
              {recipe.notes ? (
                <p className={styles.notes}>{recipe.notes}</p>
              ) : (
                <p className={styles.muted}>No notes yet.</p>
              )}
            </Section>
          </div>
        </div>
        <PanelNutrition
          recipe={recipe}
          categories={lines.flatMap(({ food }) => food?.category ?? [])}
          servings={servings}
          targets={targets}
        />
      </div>
    </div>
  );
}

type HeadProps = Pick<BodyProps, "recipe" | "own" | "today"> &
  Omit<BodyProps, "recipe" | "own" | "today" | "foods" | "targets">;

function Head({ recipe, own, today, ...on }: HeadProps) {
  const meals = recipe.mealTypes;
  const cooked = recipe.lastCooked;
  const cookedToday = cooked === today;
  const has = (tag: keyof typeof TAGS) => own !== null && TAGS[tag].has(own);
  return (
    <section className={`${styles.shHero} ${MEAL_COLOUR[meals[0]!]}`}>
      <div className={styles.shArtwrap}>
        <span className={styles.shRing} aria-hidden="true" />
        <span className={styles.shArt}>
          {recipe.photoPath ? (
            <img className={styles.photo} src={recipe.photoPath} alt="" />
          ) : (
            <DishDrawing drawing={recipe.drawing} meal={meals[0]!} />
          )}
        </span>
      </div>
      <div className={styles.shHead}>
        <div className={styles.shPills}>
          <MealTags meals={meals} />
          {has("protein") && <Pill colour="mDinner">High protein</Pill>}
          {has("veggie") && <Pill colour="mBreakfast">Veggie</Pill>}
          {has("quick") && <Pill colour="mLunch">Under 20 min</Pill>}
          {own?.favourite && (
            <span className={`${bits.mtag} ${styles.isFavourite}`}>
              ♥ Favourite
            </span>
          )}
        </div>
        <h2 className={styles.shTitle}>{recipe.name}</h2>
        {recipe.description && (
          <p className={styles.shDesc}>{recipe.description}</p>
        )}
        {recipe.archivedAt ? (
          <p>This recipe is archived and remains in your diary.</p>
        ) : (
          <>
            <div className={styles.ratebox}>
              <Stars rating={recipe.rating ?? 0} onRate={on.onRate} />
              <small>
                {recipe.rating
                  ? `Your rating ${recipe.rating} / 5`
                  : "Not rated yet"}{" "}
                · {cooked ? `Cooked ${ago(cooked, today)}` : "Not cooked yet"}
              </small>
            </div>
            <div className={styles.shActs}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnPrimary}`}
                aria-keyshortcuts="P"
                onClick={on.onPlan}
              >
                <Icon name="calendar" />
                Add to plan
                <kbd className={ui.kbd} aria-hidden="true">
                  P
                </kbd>
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost}`}
                aria-keyshortcuts="D"
                onClick={on.onDuplicate}
              >
                <Icon name="copy" />
                Duplicate
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost}`}
                disabled={cookedToday}
                onClick={on.onCooked}
              >
                <Icon name="chef" />
                {cookedToday ? "Cooked today" : "Mark cooked"}
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnDangerText}`}
                aria-keyshortcuts="Delete Backspace"
                onClick={on.onDelete}
              >
                <Icon name="trash" />
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

type PillProps = {
  colour: "mBreakfast" | "mLunch" | "mDinner";
  children: ReactNode;
};
const Pill = ({ colour, children }: PillProps) => (
  <span className={`${bits.mtag} ${ui[colour]}`}>{children}</span>
);

type StarsProps = { rating: number; onRate: (rating: number) => void };

const Stars = ({ rating, onRate }: StarsProps) => (
  <fieldset className={styles.stars}>
    <legend className={ui.srOnly}>Your rating</legend>
    {[1, 2, 3, 4, 5].map((n) => [
      <input
        key={`star-${n}`}
        type="radio"
        name="rating"
        id={`star-${n}`}
        checked={rating === n}
        onChange={() => onRate(n)}
      />,
      <label
        key={`label-${n}`}
        htmlFor={`star-${n}`}
        className={rating >= n ? styles.isOn : ""}
        title={`${n} / 5`}
      >
        <Icon name="star" />
        <span className={ui.srOnly}>{plural(n, "star")}</span>
      </label>,
    ])}
  </fieldset>
);

function Facts({ recipe }: { recipe: RecipeDetail }) {
  const { prepMin, cookMin, totalMin, difficulty } = recipe;
  const time = (minutes: number | null | undefined) =>
    minutes == null ? (
      "–"
    ) : minutes < 60 ? (
      <>
        {minutes}
        <small> min</small>
      </>
    ) : (
      duration(minutes)
    );
  return (
    <dl className={styles.metas}>
      <Fact icon="clock" name="Prep">
        {time(prepMin)}
      </Fact>
      <Fact icon="flame" name="Cook">
        {time(cookMin)}
      </Fact>
      <Fact icon="bolt" name="Total">
        {time(totalMin)}
      </Fact>
      <Fact icon="level" name="Difficulty">
        {difficulty ? DIFFICULTY[difficulty] : "–"}
      </Fact>
      <Fact icon="directions" name="Steps">
        {recipe.steps.length}
      </Fact>
      <Fact icon="health" name="Health">
        {recipe.healthScore}
        <small> / 10</small>
      </Fact>
    </dl>
  );
}

type FactProps = { icon: IconName; name: string; children: ReactNode };
const Fact = ({ icon, name, children }: FactProps) => (
  <div className={styles.meta}>
    <dt>
      <Icon name={icon} />
      {name}
    </dt>
    <dd>{children}</dd>
  </div>
);

const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** When it is planned this week, and when it was eaten. */
function ThisWeek({ own, today }: { own: LibraryRecipe; today: string }) {
  const next = planned(own.uses).length;
  const done = eaten(own.uses).length;
  return (
    <div className={styles.shPlan}>
      <Icon name="calendar" />
      <p>
        <b>
          {next
            ? `Planned ${times(next)} this week.`
            : "Nothing left to cook this week."}
        </b>
        {done > 0 && ` Eaten ${times(done)} already.`}
      </p>
      <div className={styles.chips}>
        {own.uses.map((entry) => (
          <span
            key={entry.id}
            className={`${styles.uchip} ${MEAL_COLOUR[entry.slot]} ${entry.eatenAt ? styles.isEaten : ""}`}
          >
            <i />
            {when(entry, today)}
            {entry.servings !== 1 && ` ×${entry.servings}`}
            {entry.eatenAt && " ✓"}
          </span>
        ))}
      </div>
    </div>
  );
}

type Line = RecipeDetail["ingredients"][number] & {
  food: Ingredient | undefined;
  /** In the whole recipe. */
  grams: number;
  kcal: number;
};

function linesOf(recipe: RecipeDetail, foods: Ingredient[]) {
  return recipe.ingredients.map((line): Line => {
    const food = foods.find(({ id }) => id === line.ingredientId);
    const grams = food ? toGrams(line.quantity, line.unit, food) : 0;
    return {
      ...line,
      food,
      grams,
      kcal: food ? (food.kcal100g * grams) / 100 : 0,
    };
  });
}

type IngredientsProps = {
  recipe: RecipeDetail;
  lines: Line[];
  servings: number;
  onServings: (servings: number) => void;
};

/** What to buy for the servings chosen, and where the kcal come from. */
function Ingredients({
  recipe,
  lines,
  servings,
  onServings,
}: IngredientsProps) {
  const grams = useGrams();
  const change = (next: number) =>
    onServings(Math.min(Math.max(Math.round(next) || 1, 1), 50));
  const scale = servings / recipe.servings;
  const total = lines.reduce((sum, { kcal }) => sum + kcal, 0);
  const most = Math.max(1, ...lines.map(({ kcal }) => kcal));
  return (
    <Section
      title={
        <>
          Ingredients <small>{lines.length}</small>
        </>
      }
      side={
        <div className={styles.servbox}>
          <span id="servings-label">Servings</span>
          <div className={`${form.stepper} ${styles.stepperSm}`}>
            <button
              type="button"
              aria-label="Fewer servings"
              aria-keyshortcuts="-"
              onClick={() => change(servings - 1)}
            >
              <Icon name="minus" />
            </button>
            <input
              type="number"
              min="1"
              max="50"
              aria-labelledby="servings-label"
              value={servings}
              onChange={(event) => change(event.target.valueAsNumber)}
            />
            <button
              type="button"
              aria-label="More servings"
              aria-keyshortcuts="+ ="
              onClick={() => change(servings + 1)}
            >
              <Icon name="add" />
            </button>
          </div>
        </div>
      }
    >
      <ul className={styles.ings}>
        {lines.map((line) => {
          const { food, unit } = line;
          const pieces =
            food?.defaultUnit === "piece" &&
            food?.gramsPerUnit &&
            Math.max(
              0.5,
              Math.round(((line.grams * scale) / food.gramsPerUnit) * 2) / 2,
            );
          const share = percent(line.kcal, total || 1);
          return (
            <li key={line.ingredientId} className={styles.ing}>
              <FoodThumb category={food?.category ?? "others"} size="sm" />
              <span className={styles.ingName}>
                <b>
                  {line.name}
                  {pieces && unit !== "piece" && <small>≈ {pieces} pc</small>}
                </b>
                <span
                  className={styles.ingBar}
                  title={`${share} of the recipe’s kcal`}
                >
                  <i style={{ width: percent(line.kcal, most) }} />
                </span>
              </span>
              <span className={styles.ingQ}>
                <b key={servings} className={styles.isBump}>
                  {grams(line.quantity * scale)}{" "}
                  {unit === "piece" ? "pc" : unit}
                </b>
                <small>
                  {grams(line.kcal * scale)} kcal · {share}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.ingsFoot}>
        Quantities for <b>{plural(servings, "serving")}</b>
        {servings !== recipe.servings && ` · written for ${recipe.servings}`}.
        Nutrition per serving stays the same.
      </p>
    </Section>
  );
}

type DirectionsProps = Pick<RecipeInput, "steps"> & {
  done: ReadonlySet<number>;
  onDone: (done: ReadonlySet<number>) => void;
};

/** The steps, ticked while cooking. */
function Directions({ steps, done, onDone }: DirectionsProps) {
  function toggle(step: number) {
    const next = new Set(done);
    if (!next.delete(step)) next.add(step);
    onDone(next);
  }
  return (
    <Section
      title={
        <>
          Directions <small>{plural(steps.length, "step")}</small>
        </>
      }
      side={
        done.size > 0 && (
          <button
            type="button"
            className={ui.linkSm}
            onClick={() => onDone(new Set())}
          >
            Start over
          </button>
        )
      }
    >
      {steps.length ? (
        <>
          <div className={styles.prog}>
            <i>
              <s style={{ width: percent(done.size, steps.length) }} />
            </i>
            <span>
              {done.size} of {steps.length} done
            </span>
          </div>
          <ol className={styles.steps}>
            {steps.map(({ title, body }, i) => (
              <li key={i} className={styles.stp}>
                <input
                  type="checkbox"
                  id={`step-${i}`}
                  checked={done.has(i)}
                  onChange={() => toggle(i)}
                />
                <label htmlFor={`step-${i}`}>
                  <span className={styles.stpN} aria-hidden="true">
                    <span>{i + 1}</span>
                    <Icon name="check" />
                  </span>
                  <b>{title}</b>
                  <p>{body}</p>
                </label>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className={styles.muted}>
          No steps yet. Edit the recipe to add them.
        </p>
      )}
    </Section>
  );
}
