import { useEffect, useId, useRef } from "react";
import { Button } from "../../atoms/Button/index.ts";
import { Field } from "../../atoms/Field/index.ts";
import {
  ActionList,
  type ListAction,
} from "../../molecules/ActionList/index.ts";
import styles from "./SearchPicker.module.css";

type Props = {
  title: string;
  label?: string;
  query: string;
  items: readonly ListAction[];
  onQuery: (value: string) => void;
  onSearch?: () => void;
  onClose: () => void;
  status?: string;
  loading?: boolean;
};

export function SearchPicker({
  title,
  label = "Search",
  query,
  items,
  onQuery,
  onSearch,
  onClose,
  status,
  loading,
}: Props) {
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      className={styles.dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className={styles.header}>
        <h2 id={heading}>{title}</h2>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </header>
      <form
        className={styles.search}
        onSubmit={(event) => {
          event.preventDefault();
          if (onSearch) onSearch();
          else items[0]?.run();
        }}
      >
        <Field
          label={label}
          autoFocus
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && items.length) {
              event.preventDefault();
              results.current?.querySelector("button")?.focus();
            } else if (event.key === "Enter" && !onSearch) {
              event.preventDefault();
              items[0]?.run();
            }
          }}
        />
        {onSearch && (
          <Button loading={loading} type="submit">
            Search
          </Button>
        )}
      </form>
      {status && <p role="status">{status}</p>}
      <div
        className={styles.results}
        ref={results}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          const buttons = Array.from(
            results.current?.querySelectorAll("button") ?? [],
          );
          const index = buttons.findIndex((button) => button === event.target);
          const next = index + (event.key === "ArrowDown" ? 1 : -1);
          event.preventDefault();
          if (next < 0) dialog.current?.querySelector("input")?.focus();
          else buttons[next]?.focus();
        }}
      >
        <ActionList items={items} />
      </div>
    </dialog>
  );
}
