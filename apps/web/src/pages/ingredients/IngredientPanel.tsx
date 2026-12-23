import { IngredientUsage, type Targets } from "@nutrigo/shared";
import { type ReactNode, useState } from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import { Arc } from "../shared/Arc.tsx";
import { categoryInfo } from "../shared/categories.ts";
import { fullDate } from "../shared/dates.ts";
import { energySplit, percent } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { times } from "../shared/foods.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import nutrition from "../shared/Nutrition.module.css";
import { Donut, GoalBars } from "../shared/Nutrition.tsx";
import panel from "../shared/Panel.module.css";
import { BarIcon, Fact, Panel, Section } from "../shared/Panel.tsx";
import { plural } from "../shared/plural.ts";
import { MACROS } from "../shared/SplitBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useGrams } from "../shared/use-grams.ts";
import { Bar, CategoryChip, SourceChip } from "./bits.tsx";
import { DEMO_PORTIONS } from "./demo.ts";
import styles from "./IngredientPanel.module.css";
import { cheapest, macrosOf, type PantryFood, SOURCES } from "./pantry.ts";

const Usages = z.array(IngredientUsage);

type Props = {
  /** Null while it loads. */
  food: PantryFood | null;
  /** All of them, to rank its price. */
  foods: PantryFood[];
  place: { at: number; of: number } | null;
  targets: Targets | null | undefined;
  /** Shown instead of the ingredient: loading, not found. */
  message: ReactNode;
  /** The other actions, behind the three dots. */
  menu: MenuItem[];
  onMove: (step: 1 | -1) => void;
  onClose: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onCompare: () => void;
  onDelete: () => void;
  onReplace: () => void;
  /** Takes the kcal its macros give. */
  onFixKcal: () => void;
  /** The messages: the panel stands above the rest of the page. */
  children: ReactNode;
};

/** An ingredient, over the table. */
export function IngredientPanel(props: Props) {
  const { food } = props;
  return (
    <Panel
      thing="ingredient"
      name={food?.name}
      className={styles.sh}
      place={props.place}
      crumb={
        food
          ? `Ingredients · ${categoryInfo(food.category).name}`
          : "Ingredients"
      }
      actions={
        food && (
          <>
            <BarIcon
              label="Compare"
              icon="compare"
              aria-keyshortcuts="C"
              onClick={props.onCompare}
            />
            <BarIcon
              label="Edit ingredient"
              icon="edit"
              aria-keyshortcuts="E"
              onClick={props.onEdit}
            />
            <MenuButton
              className={ui.iconBtn}
              label="More actions"
              title={food.name}
              items={props.menu}
            >
              <Icon name="more" />
            </MenuButton>
          </>
        )
      }
      toasts={props.children}
      onMove={props.onMove}
      onClose={props.onClose}
    >
      {food ? (
        <Body key={food.id} {...props} food={food} />
      ) : (
        <div className={panel.shMessage}>{props.message}</div>
      )}
    </Panel>
  );
}

type BodyProps = Omit<Props, "food"> & { food: PantryFood };

function Body({ food, foods, targets, ...on }: BodyProps) {
  const number = useNumber();
  const money = useEUR();
  const grams = useGrams();
  const macros = macrosOf(food);
  const split = energySplit(macros);
  const pieceGrams = food.defaultUnit === "piece" ? food.gramsPerUnit : null;
  const portion = pieceGrams ?? DEMO_PORTIONS[food.name] ?? 100;
  const cost = (cents: number | null, per = 1) =>
    cents === null ? "—" : money(Math.round(cents * per));
  return (
    <div className={`${styles.ish} ${categoryInfo(food.category).colour}`}>
      <Head food={food} {...on} />
      <dl className={`${panel.metas} ${styles.metas}`}>
        <Fact icon="flame" name="Energy">
          {number(Math.round(food.kcal100g))} <small>kcal</small>
        </Fact>
        <Fact icon="food-protein" name="Protein share">
          {percent(split.protein, 1)} <small>of kcal</small>
        </Fact>
        <Fact icon="euro" name="Per 100 g">
          {cost(food.costPer100g)}
        </Fact>
        <Fact icon="scale" name="10 g protein">
          {cost(food.proteinCost)}
        </Fact>
        <Fact icon="recipes" name="Used in">
          {food.recipes.length}{" "}
          <small>{food.recipes.length === 1 ? "recipe" : "recipes"}</small>
        </Fact>
      </dl>
      <div className={`${panel.shGrid} ${styles.shGrid}`}>
        <div className={panel.shMain}>
          <Facts
            food={food}
            portion={portion}
            hasPiece={pieceGrams != null}
            onFixKcal={on.onFixKcal}
          />
          <UsedIn food={food} onReplace={on.onReplace} />
        </div>
        <div className={panel.shSide}>
          <section
            className={nutrition.nutri}
            data-surface="hero"
            aria-label="Energy split"
          >
            <p className={styles.eyebrow}>Where its kcal come from</p>
            <Donut
              nutrition={macros}
              middle={percent(split.protein, 1)}
              unit="protein"
              radius={52}
              note={(share) => `${share} kcal`}
            />
            <p className={nutrition.nutriBasis}>
              Shares of kcal: <b>4 kcal</b> per g of carbs and protein, <b>9</b>{" "}
              per g of fat.
            </p>
          </section>
          {targets && (
            <Section
              title={
                <>
                  A portion in your day <small>{grams(portion)} g</small>
                </>
              }
            >
              <GoalBars
                nutrition={times(macros, portion / 100)}
                targets={targets}
              />
            </Section>
          )}
          <Section title="Price">
            <Price
              food={food}
              foods={foods}
              portion={portion}
              onAdd={on.onEdit}
            />
          </Section>
          <Section title="Source">
            <Source food={food} />
          </Section>
        </div>
      </div>
    </div>
  );
}

type HeadProps = Pick<
  BodyProps,
  "food" | "onEdit" | "onDuplicate" | "onCompare" | "onDelete"
>;

function Head({ food, onEdit, onDuplicate, onCompare, onDelete }: HeadProps) {
  const grams = useGrams();
  const { category, secondName, defaultUnit, gramsPerUnit } = food;
  const unit = {
    g: "in grams",
    ml: `in ml · ${grams(gramsPerUnit ?? 1)} g per ml`,
    piece: `1 piece = ${grams(gramsPerUnit ?? 0)} g`,
  }[defaultUnit];
  return (
    <section className={`${panel.shHero} ${styles.shHero}`}>
      <Seal food={food} />
      <div className={panel.shHead}>
        <div className={panel.shPills}>
          <CategoryChip category={category} />
          <SourceChip food={food} />
          {food.isOff && (
            <span className={`${ui.pill} ${ui.pillPlanned} ${styles.pill}`}>
              <Icon name="alert" />
              kcal check
            </span>
          )}
        </div>
        <h2 className={panel.shTitle}>{food.name}</h2>
        <p className={styles.shAlias}>
          {secondName && `${secondName} · `}
          {unit}
        </p>
        <div className={panel.shActs}>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary}`}
            onClick={onEdit}
          >
            <Icon name="edit" />
            Edit
          </button>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            aria-keyshortcuts="D"
            onClick={onDuplicate}
          >
            <Icon name="copy" />
            Duplicate
          </button>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            onClick={onCompare}
          >
            <Icon name="compare" />
            Compare
          </button>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnDangerText}`}
            aria-keyshortcuts="Delete Backspace"
            onClick={onDelete}
          >
            <Icon name="trash" />
            {food.recipes.length ? "Delete…" : "Delete"}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Its kcal, in a ring that shows where they come from. */
function Seal({ food }: { food: PantryFood }) {
  const number = useNumber();
  const split = energySplit(macrosOf(food));
  const start = { carbs: 0, protein: split.carbs, fat: 1 - split.fat };
  const colour = { carbs: styles.rC!, protein: styles.rP!, fat: styles.rF! };
  return (
    <div className={styles.seal} aria-hidden="true">
      <span className={styles.sealDash} />
      <svg className={styles.ring} viewBox="0 0 184 184">
        <circle className={styles.rTrk} cx="92" cy="92" r="84" />
        {MACROS.map(({ key }) => (
          <Arc
            key={key}
            className={colour[key]}
            centre={92}
            radius={84}
            start={start[key] * 100 + 0.3}
            length={split[key] * 100 - 0.6}
          />
        ))}
      </svg>
      <div className={styles.sealCore}>
        <Icon name={`food-${food.category}`} />
        <b>{number(Math.round(food.kcal100g))}</b>
        <small>kcal / 100 g</small>
      </div>
    </div>
  );
}

const KJ_PER_KCAL = 4.184;
/** Grams of salt for 1 mg of sodium. */
const SALT = 2.5 / 1000;

type FactsProps = {
  food: PantryFood;
  portion: number;
  hasPiece: boolean;
  onFixKcal: () => void;
};

function Facts({ food, portion, hasPiece, onFixKcal }: FactsProps) {
  const number = useNumber();
  const grams = useGrams();
  const [amount, setAmount] = useState(100);
  const by = amount / 100;
  const options = [
    { grams: 100, label: "Per 100 g" },
    {
      grams: portion,
      label: hasPiece ? "1 piece" : `Portion · ${grams(portion)} g`,
    },
  ];
  const inGrams = (value: number | null | undefined) =>
    value == null ? "—" : `${grams(value * by)} g`;
  const { sodiumMg100g: sodium } = food;
  return (
    <Section
      title={
        <>
          Nutrition facts <small>per {grams(amount)} g</small>
        </>
      }
      side={
        <div
          className={`${form.seg} ${styles.seg}`}
          role="group"
          aria-label="Amount"
        >
          {options.map((option, i) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={amount === option.grams}
              disabled={i === 1 && portion === 100}
              onClick={() => setAmount(option.grams)}
            >
              {option.label}
            </button>
          ))}
        </div>
      }
    >
      <div className={`${nutrition.facts} ${styles.facts}`}>
        <div className={styles.tot}>
          <span>Energy</span>
          <b>
            {number(Math.round(food.kcal100g * by))} kcal{" "}
            <em>{number(Math.round(food.kcal100g * by * KJ_PER_KCAL))} kJ</em>
          </b>
        </div>
        <Line name="Carbohydrates">{inGrams(food.carbs100g)}</Line>
        <Line name="of which sugars" isPart>
          {inGrams(food.sugars100g)}
        </Line>
        <Line name="Fibre">{inGrams(food.fibre100g)}</Line>
        <Line name="Protein">{inGrams(food.protein100g)}</Line>
        <Line name="Fat">{inGrams(food.fat100g)}</Line>
        <Line name="Sodium">
          {sodium == null ? (
            "—"
          ) : (
            <>
              {number(Math.round(sodium * by))} mg{" "}
              <em>{grams(sodium * by * SALT)} g salt</em>
            </>
          )}
        </Line>
        <MacroCheck food={food} onFixKcal={onFixKcal} />
      </div>
    </Section>
  );
}

type LineProps = { name: string; isPart?: boolean; children: ReactNode };

const Line = ({ name, isPart, children }: LineProps) => (
  <div className={isPart ? nutrition.sub : ""}>
    <span>{name}</span>
    <b>{children}</b>
  </div>
);

/** Do the kcal match the macros? */
function MacroCheck({
  food,
  onFixKcal,
}: Pick<FactsProps, "food" | "onFixKcal">) {
  const number = useNumber();
  const grams = useGrams();
  const { carbs, protein, fat } = macrosOf(food);
  const kcal = number(Math.round(food.macroKcal));
  const gap = `${food.gap < 0 ? "−" : "+"}${percent(Math.abs(food.gap), 1)}`;
  return (
    <div className={`${styles.atw} ${food.isOff ? styles.isOff : ""}`}>
      <Icon name={food.isOff ? "alert" : "check"} />
      <span>
        {food.isOff
          ? `kcal differ from the macros by ${gap}: they give ${kcal} kcal per 100 g.`
          : `Matches its macros: 4·${grams(carbs)} + 4·${grams(protein)} + 9·${grams(fat)} = ${kcal} kcal per 100 g (${gap})`}
      </span>
      {food.isOff && (
        <button type="button" className={ui.linkSm} onClick={onFixKcal}>
          Use {kcal}
        </button>
      )}
    </div>
  );
}

type UsedInProps = { food: PantryFood; onReplace: () => void };

function UsedIn({ food, onReplace }: UsedInProps) {
  const number = useNumber();
  const grams = useGrams();
  const usages = useApi(`/api/ingredients/${food.id}/usage`, Usages);
  const count = food.recipes.length;
  return (
    <Section
      title={
        <>
          Used in recipes <small>{count}</small>
        </>
      }
      side={
        count > 0 && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnSm} ${ui.btnSoft}`}
            onClick={onReplace}
          >
            <Icon name="swap" />
            Replace in recipes…
          </button>
        )
      }
    >
      {!count && (
        <div className={styles.delok}>
          <Icon name="check" />
          <span>Not used in any recipe yet, so it can be deleted.</span>
        </div>
      )}
      {usages.failed && (
        <p className={panel.muted}>Couldn’t load its recipes.</p>
      )}
      <div className={styles.urows}>
        {usages.data?.map((usage) => {
          const recipe = food.recipes.find(({ id }) => id === usage.id);
          if (!recipe) return null;
          const perServing = usage.grams / usage.servings;
          const kcal = (food.kcal100g * perServing) / 100;
          const share = percent(kcal, recipe.kcalPerServing || 1);
          const meal = recipe.mealTypes[0]!;
          return (
            <button
              key={usage.id}
              type="button"
              className={`${styles.urow} ${MEAL_COLOUR[meal]}`}
              onClick={() => navigate(`/recipes/${usage.id}`)}
            >
              <span className={styles.artSm} aria-hidden="true">
                <DishDrawing drawing={recipe.drawing} meal={meal} />
              </span>
              <span>
                <b>{usage.name}</b>
                <small>
                  {grams(usage.grams)} g in the recipe · {grams(perServing)} g a
                  serving
                </small>
              </span>
              <em>
                <b>{number(Math.round(kcal))} kcal</b>
                <Bar colour="kcal" share={share} />
                {share} of a serving
              </em>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

type PriceProps = {
  food: PantryFood;
  foods: PantryFood[];
  portion: number;
  onAdd: () => void;
};

function Price({ food, foods, portion, onAdd }: PriceProps) {
  const money = useEUR();
  const number = useNumber();
  const grams = useGrams();
  const { priceCents, pricePackQty, pricePackUnit, costPer100g } = food;
  if (priceCents == null || !pricePackQty)
    return (
      <>
        <p className={panel.muted}>No price yet.</p>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnSm} ${ui.btnSoft} ${styles.addPrice}`}
          onClick={onAdd}
        >
          <Icon name="add" />
          Add a price
        </button>
      </>
    );
  const cost = (cents: number | null, by = 1) =>
    cents === null ? "—" : money(Math.round(cents * by));
  const ranked = cheapest(foods);
  const rank = ranked.indexOf(food) + 1;
  return (
    <>
      <div className={styles.pricebig}>
        <b>{money(priceCents)}</b>
        <span>
          for{" "}
          {pricePackUnit === "piece"
            ? plural(pricePackQty, "piece")
            : `${number(pricePackQty)} ${pricePackUnit}`}
        </span>
      </div>
      <div className={`${nutrition.facts} ${styles.facts}`}>
        <Line name="Per 100 g">{cost(costPer100g)}</Line>
        <Line name={`Per portion (${grams(portion)} g)`}>
          {cost(costPer100g, portion / 100)}
        </Line>
        <Line name="Per 10 g of protein">{cost(food.proteinCost)}</Line>
      </div>
      {rank > 0 && (
        <p className={styles.rank}>
          <Icon name="euro" />
          <span>
            #{rank} cheapest protein of the {ranked.length} with a price
          </span>
        </p>
      )}
    </>
  );
}

function Source({ food }: { food: PantryFood }) {
  const { source, externalId, updatedAt } = food;
  const code = externalId && <code>{externalId}</code>;
  return (
    <div className={styles.srcbox}>
      {source !== "manual" && (
        <span>
          <SourceChip food={food} />
        </span>
      )}
      <p>
        {source === "ciqual" && (
          <>
            CIQUAL table (ANSES), food code {code}. Values per 100 g of edible
            part.
          </>
        )}
        {source === "off" && (
          <>
            {SOURCES.off.name} product, barcode {code}. Values as printed on the
            pack.
          </>
        )}
        {source === "ai_estimate" &&
          "Estimated by AI from the name. Check them against a pack or CIQUAL before you rely on them."}
        {source === "manual" &&
          "Entered by hand. Import it from CIQUAL to get reference values."}
      </p>
      <p className={`${panel.muted} ${styles.changed}`}>
        Last change {fullDate(updatedAt.slice(0, 10))}
      </p>
    </div>
  );
}
