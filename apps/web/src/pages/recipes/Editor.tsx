import type {
  Ingredient,
  MealType,
  RecipeDetail,
  RecipeInput,
  Targets,
} from "@nutrigo/shared";
import { useState } from "react";
import form from "../shared/Dialog.module.css";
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
import { Editor as Shell, EditorSection } from "../shared/Editor.tsx";
import editor from "../shared/Editor.module.css";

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
  const [hasTried, setTried] = useState(false);
  const problems = hasTried ? problemsOf(draft) : {};
  const block: BlockProps = {
    draft,
    problems,
    set: (change) => setDraft((old) => ({ ...old, ...change })),
  };
  const isSame = (draft: Draft) =>
    JSON.stringify(draft) === JSON.stringify(start);

  function save() {
    // A tool typed without Enter counts too.
    const typed = tool.trim();
    const tools = [...new Set([...draft.tools, ...(typed ? [typed] : [])])];
    const final = { ...draft, tools };
    if (Object.keys(problemsOf(final)).length) {
      setTried(true);
      return false;
    }
    onSave(isSame(final) && recipe ? null : inputOf(final, recipe?.rating));
    return true;
  }
  return (
    <Shell
      title={recipe ? "Edit recipe" : "New recipe"}
      sub={
        recipe
          ? `${recipe.name} · changes reach every planned meal`
          : "Nutrition is computed from the ingredients as you type"
      }
      action={recipe ? "Save changes" : "Create recipe"}
      thing="thing"
      problemCount={Object.keys(problems).length}
      isChanged={Boolean(tool) || !isSame(draft)}
      saving={saving}
      problem={problem}
      onSave={save}
      onDiscard={onDiscard}
      onClose={onClose}
    >
      <>
        <EditorSection number={1} title="Basics">
          <Basics {...block} />
        </EditorSection>
        <IngredientLines {...block} foods={foods} />
        <StepRows {...block} />
        <EditorSection number={4} title="Tools and notes">
          <ToolBox {...block} text={tool} onText={setTool} />
          <div className={editor.fld}>
            <label className={`${form.lbl} ${editor.lbl}`} htmlFor="ed-notes">
              Notes
            </label>
            <textarea
              className={editor.inp}
              id="ed-notes"
              rows={3}
              maxLength={5000}
              placeholder="Swaps, storage, what to buy fresh…"
              value={draft.notes}
              onChange={(event) => block.set({ notes: event.target.value })}
            />
          </div>
        </EditorSection>
      </>
      <Live draft={draft} foods={foods} targets={targets} />
    </Shell>
  );
}
