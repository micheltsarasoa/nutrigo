import { type DragEvent, type KeyboardEvent, useState } from "react";
import { flushSync } from "react-dom";
import styles from "./Editor.module.css";

/**
 * Rows moved with their handle, or with Alt + ↑ ↓ from any of their fields.
 * Spread `row(i)` on the row and `grip(i)` on the handle.
 */
export function useReorder(
  count: number,
  onMove: (from: number, to: number) => void,
) {
  /** The row whose handle is held: only that one can be dragged. */
  const [held, setHeld] = useState<number | null>(null);
  const [isDragging, setDragging] = useState(false);
  const [over, setOver] = useState<{ row: number; isAfter: boolean } | null>(
    null,
  );

  function step(event: KeyboardEvent<HTMLElement>, from: number) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    event.stopPropagation();
    const to = from + by;
    if (to < 0 || to >= count) return;
    // A row that moves in the page loses the focus.
    const field = document.activeElement as HTMLElement;
    flushSync(() => onMove(from, to));
    field.focus();
  }
  function stop() {
    setHeld(null);
    setDragging(false);
    setOver(null);
  }

  return {
    /** Its look while a row is dragged. */
    classOf: (row: number) =>
      [
        isDragging && held === row && styles.isDrag,
        over?.row === row &&
          (over.isAfter ? styles.dropAfter : styles.dropBefore),
      ]
        .filter(Boolean)
        .join(" "),
    row: (row: number) => ({
      draggable: held === row,
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.altKey) step(event, row);
      },
      onDragStart: (event: DragEvent) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", "");
        setDragging(true);
      },
      onDragOver: (event: DragEvent) => {
        if (held === null) return;
        event.preventDefault();
        setOver(held === row ? null : { row, isAfter: isLowerHalf(event) });
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        if (held !== null && held !== row) {
          const to = row + Number(isLowerHalf(event));
          onMove(held, to > held ? to - 1 : to);
        }
        stop();
      },
      onDragEnd: stop,
    }),
    grip: (row: number) => ({
      onPointerDown: () => setHeld(row),
      onPointerUp: () => setHeld(null),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => step(event, row),
    }),
  };
}

function isLowerHalf(event: DragEvent) {
  const { top, height } = event.currentTarget.getBoundingClientRect();
  return event.clientY > top + height / 2;
}
