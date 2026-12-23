import type { Ingredient } from "@nutrigo/shared";
import { type KeyboardEvent, useState } from "react";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import { useOptions } from "../../shell/use-options.ts";
import form from "../shared/Dialog.module.css";
import { Marked } from "../shared/Marked.tsx";
import { plural } from "../shared/plural.ts";
import editor from "../shared/Editor.module.css";
import styles from "./Editor.module.css";
import { useGrams } from "../shared/use-grams.ts";

type Props = {
  id: string;
  label: string;
  text: string;
  isPicked: boolean;
  isInvalid: boolean;
  problemId: string;
  foods: Ingredient[];
  /** Already on another line: they come last. */
  used: ReadonlySet<number>;
  onText: (text: string) => void;
  onPick: (food: Ingredient) => void;
};

/** Finds an ingredient while typing. The list is open while the field has the focus. */
export function FoodField({
  id,
  label,
  text,
  isPicked,
  isInvalid,
  problemId,
  foods,
  used,
  onText,
  onPick,
}: Props) {
  const number = useNumber();
  const grams = useGrams();
  const [isOpen, setOpen] = useState(false);
  const words = fold(text).split(/\s+/).filter(Boolean);
  const rank = ({ id, name }: Ingredient) =>
    2 * Number(used.has(id)) +
    Number(words[0] !== undefined && !fold(name).startsWith(words[0]));
  const found = isOpen
    ? foods
        .filter(({ name, secondName }) =>
          words.every((w) => fold(`${name} ${secondName ?? ""}`).includes(w)),
        )
        .toSorted(
          (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "fr"),
        )
    : [];
  function pick(i: number) {
    setOpen(false);
    onPick(found[i]!);
  }
  const options = useOptions(found.length, pick);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && isOpen) {
      event.preventDefault(); // or the dialog closes
      event.stopPropagation();
      return setOpen(false);
    }
    const isTab = event.key === "Tab" && !event.shiftKey;
    if (isTab && text.trim() && !isPicked && found.length) {
      event.preventDefault();
      return pick(options.active);
    }
    if (!isOpen && event.key.startsWith("Arrow")) setOpen(true);
    else options.input.onKeyDown(event);
  }
  return (
    <>
      <input
        {...options.input}
        className={`${editor.inp} ${isOpen ? styles.isSearching : ""}`}
        id={id}
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={isOpen ? options.list.id : undefined}
        aria-invalid={isInvalid}
        aria-describedby={problemId}
        placeholder="Search your ingredients…"
        value={text}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          onText(event.target.value);
          setOpen(true);
          options.reset();
        }}
      />
      {isOpen && (
        <div
          ref={(node) => node?.showPopover?.()}
          popover="manual"
          className={styles.ipop}
          // A click in the list keeps the focus in the field.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
        >
          {found.length ? (
            <>
              <div className={styles.ipopHint}>
                {words.length
                  ? `${found.length} ${found.length === 1 ? "match" : "matches"}`
                  : `Your ${plural(foods.length, "ingredient")}`}{" "}
                · per 100 g · Enter to pick
              </div>
              <ul {...options.list} aria-label="Ingredients">
                {found.map((food, i) => (
                  <li
                    key={food.id}
                    {...options.option(i)}
                    aria-selected={i === options.active}
                    className={`${form.res} ${styles.res} ${i === options.active ? form.isActive : ""}`}
                  >
                    <FoodThumb category={food.category} size="sm" />
                    <span className={form.resBody}>
                      <span className={form.resName}>
                        <Marked text={food.name} word={words[0] ?? ""} />
                      </span>
                      <span className={form.resMeta}>
                        {number(Math.round(food.kcal100g))} kcal · P{" "}
                        {grams(food.protein100g)} g
                        {used.has(food.id) && " · already in"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={styles.ipopEmpty} role="status">
              Nothing called “{text.trim()}” in your ingredients. Add new ones
              on the Ingredients page.
            </p>
          )}
        </div>
      )}
    </>
  );
}
