import { Fragment, useEffect, useRef } from "react";
import { Icon } from "../design-system/atoms/Icon/index.ts";
import type { PageCommands } from "./palette-commands.ts";
import styles from "./Palette.module.css";
import ui from "./ui.module.css";
import { useOptions } from "./use-options.ts";

type Props = {
  commands: PageCommands;
  query: string;
  onQuery: (query: string) => void;
  onClose: () => void;
};

/** `.palette` of the prototype: search, then ↑ ↓ and Enter. */
export function Palette({ commands, query, onQuery, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const found = commands(query);
  const options = useOptions(found.length, (i) => {
    onClose();
    found[i]!.run();
  });
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`${ui.page} ${styles.palette}`}
      aria-label="Search and commands"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
    >
      <div className={styles.palInput}>
        <Icon name="search" />
        <input
          {...options.input}
          autoFocus
          aria-label="Search foods, recipes and actions"
          placeholder="Search foods, recipes, actions… try “skyr 150 breakfast”"
          value={query}
          onChange={(event) => {
            onQuery(event.target.value);
            options.reset();
          }}
        />
        <kbd className={ui.kbd}>Esc</kbd>
      </div>
      <ul {...options.list} className={styles.palList} aria-label="Results">
        {found.map((command, i) => (
          <Fragment key={command.id}>
            {command.group !== found[i - 1]?.group && (
              <li className={styles.palGroup} role="presentation">
                {command.group}
              </li>
            )}
            <li
              {...options.option(i)}
              aria-selected={i === options.active}
              className={[
                styles.palOpt,
                command.quick && styles.palOptQuick,
                i === options.active && styles.isActive,
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {command.mark}
              <span className={styles.palBody}>
                <span className={styles.palLabel}>{command.label}</span>
                {command.detail && (
                  <span className={styles.palSub}>{command.detail}</span>
                )}
              </span>
              <span className={styles.palEnd}>{command.end}</span>
            </li>
          </Fragment>
        ))}
      </ul>
      {!found.length && (
        <p className={styles.palEmpty} role="status">
          Nothing matches “{query}”.
        </p>
      )}
      <div className={styles.palFoot}>
        <span>
          <kbd className={ui.kbd}>↑</kbd>
          <kbd className={ui.kbd}>↓</kbd> move
        </span>
        <span>
          <kbd className={ui.kbd}>Enter</kbd> choose
        </span>
        <span>
          Add in one go: <em>name · quantity · meal</em>
        </span>
      </div>
    </dialog>
  );
}
