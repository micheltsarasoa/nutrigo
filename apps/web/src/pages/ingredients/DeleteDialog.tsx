import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { categoryInfo } from "../shared/categories.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { plural } from "../shared/plural.ts";
import styles from "./Dialogs.module.css";
import { type PantryFood, SOURCES } from "./pantry.ts";

type Props = {
  /** In no recipe. */
  foods: PantryFood[];
  /** Selected too, but a recipe uses them. */
  kept: PantryFood[];
  saving: boolean;
  problem: string | null;
  onDelete: () => void;
  onClose: () => void;
};

/** `#del-dialog` of the prototype, for ingredients that no recipe uses. */
export function DeleteDialog({
  foods,
  kept,
  saving,
  problem,
  onDelete,
  onClose,
}: Props) {
  const number = useNumber();
  const one = foods.length === 1 ? foods[0]! : null;
  const more = foods.length - 5;
  return (
    <Dialog
      className={styles.isDel}
      danger
      icon="trash"
      title={
        one
          ? `Delete “${one.name}”?`
          : `Delete ${foods.length} unused ingredients?`
      }
      sub="You can undo for 5 seconds"
      cancel="Keep"
      action={{
        label: one ? "Delete" : `Delete ${foods.length}`,
        icon: "trash",
        disabled: saving || !foods.length,
      }}
      problem={problem}
      onSubmit={onDelete}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        <div className={styles.delbody}>
          <div className={styles.delhead}>
            <span className={styles.stack}>
              {foods.slice(0, 6).map(({ id, category }) => (
                <FoodThumb key={id} category={category} />
              ))}
            </span>
            <p>
              {one
                ? `${categoryInfo(one.category).name} · ${number(Math.round(one.kcal100g))} kcal per 100 g${one.source === "manual" ? "" : ` · imported from ${SOURCES[one.source].name}`}.`
                : `${namesOf(foods.slice(0, 5))}${more > 0 ? ` and ${more} more` : ""}.`}
            </p>
          </div>
          <div className={styles.delok}>
            <Icon name="check" />
            <span>
              {one
                ? "Not used in any recipe"
                : "None of them is used in a recipe"}
              , so nothing else changes.
            </span>
          </div>
          {kept.length > 0 && (
            <div className={styles.delwarn}>
              <b>
                {plural(kept.length, "selected ingredient")}{" "}
                {kept.length === 1 ? "stays" : "stay"}:
              </b>
              <small>
                {kept
                  .map(
                    ({ name, recipes }) =>
                      `${name} (${plural(recipes.length, "recipe")})`,
                  )
                  .join(", ")}
                . Recipes use {kept.length === 1 ? "it" : "them"}.
              </small>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

const namesOf = (foods: PantryFood[]) =>
  foods.map(({ name }) => name).join(", ");
