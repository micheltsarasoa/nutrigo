import { type KeyboardEvent, useRef } from "react";
import { flushSync } from "react-dom";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import form from "../shared/Dialog.module.css";
import { moved, newStep, type Step } from "./draft.ts";
import type { BlockProps } from "./Editor.tsx";
import { Grip, RemoveButton } from "./EditorIngredients.tsx";
import { EditorSection } from "../shared/Editor.tsx";
import editor from "../shared/Editor.module.css";
import styles from "./Editor.module.css";
import { useReorder } from "./use-reorder.ts";

/** The steps in order. */
export function StepRows({ draft, problems, set }: BlockProps) {
  const { steps } = draft;
  const list = useRef<HTMLOListElement>(null);
  const reorder = useReorder(steps.length, (from, to) =>
    set({ steps: moved(steps, from, to) }),
  );
  const change = (key: number, step: Partial<Step>) =>
    set({ steps: steps.map((s) => (s.key === key ? { ...s, ...step } : s)) });
  const focus = (id: string) =>
    list.current!.querySelector<HTMLElement>(`#${id}`)?.focus();
  function add() {
    const step = newStep();
    flushSync(() => set({ steps: [...steps, step] }));
    focus(`step-title-${step.key}`);
  }
  return (
    <EditorSection number={3} title="Steps" side="Drag or Alt + ↑ ↓ to reorder">
      <ol ref={list} className={styles.srows} aria-label="Steps, in order">
        {steps.map(({ key, title, body }, i) => {
          const problem = problems[`step-${key}`];
          return (
            <li
              key={key}
              className={`${styles.sr} ${reorder.classOf(i)}`}
              {...reorder.row(i)}
            >
              <Grip label={`Move step ${i + 1}`} {...reorder.grip(i)} />
              <span className={styles.srN} aria-hidden="true">
                {i + 1}
              </span>
              <div className={styles.srF}>
                <input
                  className={editor.inp}
                  id={`step-title-${key}`}
                  aria-label={`Step ${i + 1} title`}
                  aria-invalid={Boolean(problem)}
                  aria-describedby={`step-problem-${key}`}
                  type="text"
                  maxLength={100}
                  autoComplete="off"
                  placeholder="Title, e.g. Brown the onions"
                  value={title}
                  onChange={(event) =>
                    change(key, { title: event.target.value })
                  }
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.ctrlKey || event.metaKey)
                      return;
                    event.preventDefault();
                    focus(`step-body-${key}`);
                  }}
                />
                <textarea
                  className={editor.inp}
                  id={`step-body-${key}`}
                  aria-label={`Step ${i + 1} details`}
                  rows={2}
                  maxLength={2000}
                  placeholder="What to do, how long, how hot"
                  value={body}
                  onChange={(event) =>
                    change(key, { body: event.target.value })
                  }
                />
                <p className={styles.srE} id={`step-problem-${key}`}>
                  {problem}
                </p>
              </div>
              <RemoveButton
                label={`Remove step ${i + 1}`}
                onClick={() =>
                  set({ steps: steps.filter((s) => s.key !== key) })
                }
              />
            </li>
          );
        })}
      </ol>
      <button type="button" className={styles.addrow} onClick={add}>
        <Icon name="add" />
        Add step
      </button>
    </EditorSection>
  );
}

type ToolProps = BlockProps & {
  /** The tool being typed. */
  text: string;
  onText: (text: string) => void;
};

/** Enter or a comma adds a tool, Backspace in an empty field takes the last one off. */
export function ToolBox({ draft, set, text, onText }: ToolProps) {
  const { tools } = draft;
  const field = useRef<HTMLInputElement>(null);
  function onKeyDown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey) return;
    const name = text.trim();
    if (event.key === "Enter" || (event.key === "," && name)) {
      event.preventDefault();
      if (name) set({ tools: [...new Set([...tools, name])] });
      onText("");
    } else if (event.key === "Backspace" && !text)
      set({ tools: tools.slice(0, -1) });
  }
  return (
    <div className={editor.fld}>
      <label className={`${form.lbl} ${editor.lbl}`} htmlFor="ed-tool">
        Tools
      </label>
      <div className={styles.toolbox}>
        {tools.map((tool) => (
          <span key={tool} className={styles.tchip}>
            {tool}
            <button
              type="button"
              aria-label={`Remove ${tool}`}
              onClick={() => {
                set({ tools: tools.filter((t) => t !== tool) });
                field.current!.focus();
              }}
            >
              <Icon name="close" />
            </button>
          </span>
        ))}
        <input
          ref={field}
          id="ed-tool"
          type="text"
          maxLength={100}
          autoComplete="off"
          placeholder="Type a tool, then Enter"
          value={text}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
}
