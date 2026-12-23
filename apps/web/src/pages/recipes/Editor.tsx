import type {
  Ingredient,
  MealType,
  RecipeDetail,
  RecipeInput,
  Targets,
} from "@nutrigo/shared";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { plural } from "../shared/plural.ts";
import {
  blankDraft,
  type Draft,
  draftOf,
  inputOf,
  problemsOf,
} from "./draft.ts";
import { Basics } from "./EditorBasics.tsx";
import { IngredientLines } from "./EditorIngredients.tsx";
import { Live } from "./EditorLive.tsx";
import { StepRows, ToolBox } from "./EditorSteps.tsx";
import { EditorSection } from "./EditorSection.tsx";
import styles from "./Editor.module.css";

type Props = {
  /** Null for a new one. */
  recipe: RecipeDetail | null;
  /** What a new one starts with. */
  meal: MealType;
  name: string;
  foods: Ingredient[];
  targets: Targets | null | undefined;
  saving: boolean;
  problem: string | null;
  /** Null when nothing changed. */
  onSave: (input: RecipeInput | null) => void;
  onDiscard: () => void;
  onClose: () => void;
};

/** What each block of the editor gets. */
export type BlockProps = {
  draft: Draft;
  /** What to fix, by field: see problemsOf. */
  problems: Record<string, string>;
  set: (change: Partial<Draft>) => void;
};

/** `#editor` of the prototype: a recipe on the left, its nutrition on the right, live. */
export function Editor({
  recipe,
  meal,
  name,
  foods,
  targets,
  saving,
  problem,
  onSave,
  onDiscard,
  onClose,
}: Props) {
  const [start] = useState(() =>
    recipe ? draftOf(recipe) : blankDraft(meal, name),
  );
  const [draft, setDraft] = useState(start);
  const [tool, setTool] = useState("");
  /** Problems show from the first try. */
  const [tried, setTried] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const problems = tried ? problemsOf(draft) : {};
  const count = Object.keys(problems).length;
  const block: BlockProps = {
    draft,
    problems,
    set: (change) => setDraft((old) => ({ ...old, ...change })),
  };

  function focusFirstProblem() {
    const field = body.current!.querySelector<HTMLElement>(
      "[aria-invalid=true], [data-invalid=true]",
    );
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center" });
  }
  useEffect(() => {
    if (tried) focusFirstProblem();
  }, [tried]);

  function save() {
    // A tool typed without Enter counts too.
    const typed = tool.trim();
    const tools = [...new Set([...draft.tools, ...(typed ? [typed] : [])])];
    const final = { ...draft, tools };
    if (Object.keys(problemsOf(final)).length) return setTried(tried + 1);
    const isSame = JSON.stringify(final) === JSON.stringify(start);
    onSave(isSame && recipe ? null : inputOf(final, recipe?.rating));
  }
  function keepEditing() {
    flushSync(() => setDiscarding(false));
    const form = body.current!.closest("form")!;
    form.querySelector<HTMLElement>("[type=submit]")!.focus();
  }
  function close() {
    if (discarding) keepEditing();
    else if (tool || JSON.stringify(draft) !== JSON.stringify(start))
      setDiscarding(true);
    else onClose();
  }
  return (
    <Dialog
      className={styles.isEditor}
      icon="edit"
      title={recipe ? "Edit recipe" : "New recipe"}
      sub={
        recipe
          ? `${recipe.name} · changes reach every planned meal`
          : "Nutrition is computed from the ingredients as you type"
      }
      action={{
        label: recipe ? "Save changes" : "Create recipe",
        icon: "check",
        disabled: saving,
      }}
      problem={problem}
      footStart={
        discarding ? (
          <div className={form.delc} role="group" aria-label="Unsaved changes">
            <span>Discard your changes?</span>
            <button
              type="button"
              autoFocus
              className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
              onClick={keepEditing}
            >
              Keep editing
            </button>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSm} ${ui.btnDanger}`}
              onClick={onDiscard}
            >
              Discard
            </button>
          </div>
        ) : (
          count > 0 && (
            <button
              type="button"
              className={styles.edfootErr}
              onClick={focusFirstProblem}
            >
              <Icon name="alert" />
              <span>{plural(count, "thing")} to fix</span>
            </button>
          )
        )
      }
      footEnd={
        <span className={styles.edfootHint}>
          <kbd className={ui.kbd}>Ctrl</kbd>
          <kbd className={ui.kbd}>Enter</kbd> save
        </span>
      }
      onSubmit={save}
      onClose={close}
    >
      <div ref={body} className={styles.ed}>
        <div className={styles.edForm}>
          <EditorSection number={1} title="Basics">
            <Basics {...block} />
          </EditorSection>
          <IngredientLines {...block} foods={foods} />
          <StepRows {...block} />
          <EditorSection number={4} title="Tools and notes">
            <ToolBox {...block} text={tool} onText={setTool} />
            <div className={styles.fld}>
              <label className={`${form.lbl} ${styles.lbl}`} htmlFor="ed-notes">
                Notes
              </label>
              <textarea
                className={styles.inp}
                id="ed-notes"
                rows={3}
                maxLength={5000}
                placeholder="Swaps, storage, what to buy fresh…"
                value={draft.notes}
                onChange={(event) => block.set({ notes: event.target.value })}
              />
            </div>
          </EditorSection>
        </div>
        <Live draft={draft} foods={foods} targets={targets} />
      </div>
    </Dialog>
  );
}
