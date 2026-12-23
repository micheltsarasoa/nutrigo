import { IngredientUsage, replacedGrams } from "@nutrigo/shared";
import { type KeyboardEvent, useState } from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { DishTile } from "../shared/DishThumb.tsx";
import { plural } from "../shared/plural.ts";
import { useApi } from "../shared/use-api.ts";
import { useGrams } from "../shared/use-grams.ts";
import styles from "./Dialogs.module.css";
import { closest, filterFoods, NO_FILTER, type PantryFood } from "./pantry.ts";

const Usages = z.array(IngredientUsage);

export type Replacement = {
  by: PantryFood;
  match: "weight" | "energy";
  thenDelete: boolean;
};

type Props = {
  food: PantryFood;
  foods: PantryFood[];
  /** Opened by Delete: the recipes that use it are in the way. */
  isBlocked: boolean;
  saving: boolean;
  problem: string | null;
  onReplace: (replacement: Replacement) => void;
  onClose: () => void;
};

const signed = (value: number, text: string) =>
  `${value < 0 ? "−" : "+"}${text}`;

/** `#del-dialog` of the prototype, for an ingredient that recipes use: puts another one in its place. */
export function ReplaceDialog({
  food,
  foods,
  isBlocked,
  saving,
  problem,
  onReplace,
  onClose,
}: Props) {
  const number = useNumber();
  const grams = useGrams();
  const usages = useApi(`/api/ingredients/${food.id}/usage`, Usages);
  const [query, setQuery] = useState("");
  const [byId, setById] = useState<number | null>(null);
  const [keepsKcal, setKeepsKcal] = useState(false);
  const [thenDelete, setThenDelete] = useState(isBlocked);
  const count = food.recipes.length;
  const by = foods.find(({ id }) => id === byId) ?? null;

  const found = query.trim()
    ? filterFoods(foods, { ...NO_FILTER, query })
        .filter(({ id }) => id !== food.id)
        .slice(0, 6)
    : closest(food, foods, 6);
  // The chosen one stays in sight.
  const choices =
    by && !found.includes(by) ? [by, ...found.slice(0, 5)] : found;

  const canKeepKcal = food.kcal100g > 0 && by?.kcal100g !== 0;
  const match = keepsKcal && canKeepKcal ? "energy" : "weight";
  const uses = (usages.data ?? []).flatMap((usage) => {
    const recipe = food.recipes.find(({ id }) => id === usage.id);
    return recipe ? { ...usage, recipe } : [];
  });
  const preview =
    by &&
    uses.map(({ id, name, grams: weight, servings, recipe }) => {
      const next = replacedGrams(weight, food, by, match);
      const change = (per100: (food: PantryFood) => number) =>
        (per100(by) * next - per100(food) * weight) / 100 / servings;
      return {
        id,
        name,
        weight,
        next,
        before: recipe.kcalPerServing,
        kcal: change((food) => food.kcal100g),
        protein: change((food) => food.protein100g),
      };
    });
  const protein = preview?.length
    ? preview.reduce((sum, row) => sum + row.protein, 0) / preview.length
    : 0;

  function pickFirst(event: KeyboardEvent) {
    if (event.key !== "Enter" || !found[0]) return;
    event.preventDefault();
    setById(found[0].id);
  }
  return (
    <Dialog
      className={styles.isDel}
      icon={isBlocked ? "alert" : "swap"}
      warning={isBlocked}
      title={
        isBlocked
          ? `“${food.name}” is used in ${plural(count, "recipe")}`
          : `Replace “${food.name}” in recipes`
      }
      sub={
        isBlocked
          ? "It can’t be deleted while a recipe uses it"
          : count === 1
            ? "Swap it in its recipe"
            : `Swap it in all ${count} recipes at once`
      }
      cancel="Keep"
      action={{
        label: by
          ? `Replace in ${plural(count, "recipe")}${thenDelete ? " and delete" : ""}`
          : "Pick a substitute",
        icon: "swap",
        disabled: saving || !by,
        isDanger: thenDelete,
      }}
      problem={problem}
      onSubmit={() => by && onReplace({ by, match, thenDelete })}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        <div className={styles.delbody}>
          <div className={isBlocked ? styles.blocked : undefined}>
            {isBlocked && (
              <div>
                <Icon name="alert" />
                <p>
                  <b>Not deleted.</b> These recipes still use it. Replace it
                  everywhere in one go below, or edit each recipe first.
                </p>
              </div>
            )}
            <div className={styles.rlist}>
              {uses.map(({ id, name, grams: weight, servings, recipe }) => (
                <div key={id} className={styles.rl}>
                  <DishTile
                    drawing={recipe.drawing}
                    meal={recipe.mealTypes[0]!}
                    size="sm"
                  />
                  <b>{name}</b>
                  <small>
                    {grams(weight)} g · {servings} serv.
                  </small>
                </div>
              ))}
            </div>
            {usages.failed && (
              <p role="alert">
                Couldn’t load its recipes.{" "}
                <button
                  type="button"
                  className={ui.linkSm}
                  onClick={usages.reload}
                >
                  Try again
                </button>
              </p>
            )}
          </div>
          <section className={styles.repl} aria-labelledby="replace-title">
            <div className={styles.replH}>
              <Icon name="swap" />
              <b id="replace-title">Replace in recipes with…</b>
            </div>
            <label className={`${ui.field} ${styles.search}`}>
              <Icon name="search" />
              <input
                type="search"
                aria-label="Search a substitute"
                autoComplete="off"
                spellCheck={false}
                placeholder="Search any ingredient, or pick a close match"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={pickFirst}
              />
            </label>
            <div
              className={styles.subs}
              role="radiogroup"
              aria-label="Substitute"
            >
              {choices.map((choice) => {
                const more = choice.kcal100g - food.kcal100g;
                return (
                  <span key={choice.id}>
                    <input
                      type="radio"
                      name="substitute"
                      id={`by-${choice.id}`}
                      checked={choice.id === byId}
                      onChange={() => setById(choice.id)}
                    />
                    <label htmlFor={`by-${choice.id}`}>
                      <FoodThumb category={choice.category} size="xs" />
                      <b>{choice.name}</b>
                      <small>
                        {grams(choice.protein100g)} g prot. ·{" "}
                        {more
                          ? `${signed(more, number(Math.round(Math.abs(more))))} kcal`
                          : "same kcal"}
                      </small>
                    </label>
                  </span>
                );
              })}
            </div>
            {!choices.length && (
              <p className={styles.muted}>Nothing matches “{query}”.</p>
            )}
            <label className={styles.swtog}>
              <input
                type="checkbox"
                checked={match === "energy"}
                disabled={!canKeepKcal}
                onChange={(event) => setKeepsKcal(event.target.checked)}
              />
              <span>
                <b>Keep each recipe’s kcal</b> by adjusting the grams
              </span>
            </label>
            {isBlocked && (
              <label className={styles.swtog}>
                <input
                  type="checkbox"
                  checked={thenDelete}
                  onChange={(event) => setThenDelete(event.target.checked)}
                />
                <span>
                  Then delete <b>{food.name}</b>
                </span>
              </label>
            )}
            <div className={styles.rpv} aria-live="polite">
              {preview && (
                <>
                  <table>
                    <thead>
                      <tr className={`${styles.rpvR} ${styles.h}`}>
                        <th>Recipe</th>
                        <th>Grams</th>
                        <th>kcal / serving</th>
                        <th>Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.map((row) => {
                        const kcal = Math.round(row.kcal);
                        const look = !kcal
                          ? styles.eq
                          : kcal > 0
                            ? styles.up
                            : styles.down;
                        return (
                          <tr key={row.id} className={styles.rpvR}>
                            <td>{row.name}</td>
                            <td>
                              {row.next !== row.weight && (
                                <>{grams(row.weight)} → </>
                              )}
                              {row.next === row.weight ? (
                                grams(row.next)
                              ) : (
                                <b>{grams(row.next)}</b>
                              )}{" "}
                              g
                            </td>
                            <td>
                              <s>{number(Math.round(row.before))}</s> →{" "}
                              <b>{number(Math.round(row.before + row.kcal))}</b>
                            </td>
                            <td className={`${styles.dk} ${look}`}>
                              {kcal
                                ? signed(kcal, number(Math.abs(kcal)))
                                : "±0"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className={styles.muted}>
                    Protein per serving:{" "}
                    {Math.round(protein)
                      ? `${signed(protein, grams(Math.abs(protein)))} g on average`
                      : "about the same"}
                    . Undo puts everything back.
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </Dialog>
  );
}
