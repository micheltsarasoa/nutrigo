import { useEffect, useId, useRef, useState } from "react";
import { MealType } from "@nutrigo/shared";
import { Button } from "../../atoms/Button/index.ts";
import { Field } from "../../atoms/Field/index.ts";
import { Select } from "../../atoms/Select/index.ts";
import { SearchField } from "../../atoms/SearchField/index.ts";
import { Stepper } from "../../atoms/Stepper/index.ts";
import { PhotoOrPlaceholder } from "../../molecules/PhotoOrPlaceholder/index.ts";
import styles from "./RecipePicker.module.css";

export const RECIPE_DRAG = "application/x-nutrigo-recipe";

export type PickerRecipe = {
  id: number;
  title: string;
  mealType: "breakfast" | "lunch" | "snack" | "dinner";
  kcalPerServing: number;
  photo: string | null;
  mosaic: string[];
  ingredient?: boolean;
};

type Props = {
  open: boolean;
  drawer?: boolean;
  /** Names the dialog, e.g. "Add to Tuesday · Lunch". */
  heading: string;
  /** Already filtered by `query`: the page searches. */
  recipes: PickerRecipe[];
  loading?: boolean;
  query: string;
  /** The add failed: shown above the buttons, the servings step stays. */
  error?: string | null;
  saving?: boolean;
  includeFoods?: boolean;
  chooseSlot?: boolean;
  onQueryChange: (query: string) => void;
  /** The dialog doesn't close itself on Add: the page sets open=false on success. */
  onPick: (recipe: PickerRecipe, servings: number, slot?: MealType) => void;
  /** Called once whenever the dialog closes: Cancel, Esc, or open turning false. */
  onClose: () => void;
};

// Derived from SettingsDialog (dialog shell) and the RecipeList toolbar (search,
// empty states); no sketch of its own (owner decision, 2026-10-15). Two steps in
// one dialog: search and pick, then servings. Props only, no fetching.
export function RecipePicker({
  open,
  drawer,
  heading,
  recipes,
  loading = false,
  query,
  error,
  saving = false,
  includeFoods,
  chooseSlot,
  onQueryChange,
  onPick,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [picked, setPicked] = useState<PickerRecipe | null>(null);
  const [servings, setServings] = useState(1);
  const [slot, setSlot] = useState<MealType>("snack");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
    if (!open) {
      setPicked(null);
      setServings(1);
    }
  }, [open]);

  let body;
  if (picked) {
    body = (
      <>
        <div className={styles.row}>
          <PhotoOrPlaceholder {...picked} size="mini" />
          <span className={styles.name}>{picked.title}</span>
        </div>
        <div className={styles.servings}>
          {picked.ingredient ? (
            <Field
              label="Quantity"
              unit="g"
              type="number"
              min={0.01}
              value={servings || ""}
              onChange={(event) => setServings(Number(event.target.value))}
            />
          ) : (
            <>
              <span aria-hidden="true">Servings</span>
              <Stepper
                label="Servings"
                value={servings}
                min={1}
                max={12}
                onChange={setServings}
              />
            </>
          )}
          <b className={styles.total}>
            {Math.round(picked.kcalPerServing * servings).toLocaleString("en")}{" "}
            kcal
          </b>
        </div>
        {chooseSlot && (
          <Select
            label="Meal"
            value={slot}
            options={MealType.options.map((value) => ({
              value,
              text: value.charAt(0).toUpperCase() + value.slice(1),
            }))}
            onChange={(event) => setSlot(MealType.parse(event.target.value))}
          />
        )}
      </>
    );
  } else if (loading) {
    body = (
      <p role="status" className={styles.muted}>
        {includeFoods ? "Loading foods…" : "Loading recipes…"}
      </p>
    );
  } else if (recipes.length === 0) {
    body = (
      <p className={styles.muted}>
        <b>
          {includeFoods
            ? "No foods match"
            : query === ""
              ? "No recipes yet"
              : "No recipes match"}
        </b>
      </p>
    );
  } else {
    body = (
      <ul className={styles.list}>
        {recipes.map((r) => (
          <li key={`${r.ingredient ? "food" : "recipe"}/${r.id}`}>
            <button
              type="button"
              className={`${styles.row} ${styles.pick}`}
              draggable={drawer && !r.ingredient}
              onDragStart={
                drawer && !r.ingredient
                  ? (event) => {
                      event.dataTransfer.effectAllowed = "copy";
                      event.dataTransfer.setData(RECIPE_DRAG, String(r.id));
                    }
                  : undefined
              }
              onClick={() => {
                setPicked(r);
                setSlot(r.mealType);
                setServings(r.ingredient ? 100 : 1);
              }}
            >
              <PhotoOrPlaceholder {...r} size="mini" />
              <span className={styles.name}>{r.title}</span>
              <span className={styles.muted}>
                {r.ingredient
                  ? `${Math.round(r.kcalPerServing * 100)} kcal / 100 g`
                  : `${r.kcalPerServing} kcal`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  const content = (
    <div className={styles.content}>
      <h2 id={titleId} className={styles.title}>
        {heading}
      </h2>
      {!picked && (
        <SearchField
          label={
            includeFoods && chooseSlot
              ? "Search foods and recipes"
              : "Search recipes"
          }
          size="sm"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
      )}
      {body}
      {error && (
        <div role="alert" className={styles.alert}>
          <p>{error}</p>
        </div>
      )}
      <div className={styles.actions}>
        {picked && (
          <Button variant="ghost" onClick={() => setPicked(null)}>
            Back
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={() => (drawer ? onClose() : dialogRef.current?.close())}
        >
          {drawer ? "Close drawer" : "Cancel"}
        </Button>
        {picked && (
          <Button
            icon="check"
            loading={saving}
            disabled={!Number.isFinite(servings) || servings <= 0}
            onClick={() =>
              chooseSlot
                ? onPick(picked, servings, slot)
                : onPick(picked, servings)
            }
          >
            Add
          </Button>
        )}
      </div>
    </div>
  );
  if (drawer)
    return open ? (
      <aside className={styles.drawer} aria-labelledby={titleId}>
        {content}
      </aside>
    ) : null;
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={styles.dialog}
      onClose={onClose}
    >
      {content}
    </dialog>
  );
}
