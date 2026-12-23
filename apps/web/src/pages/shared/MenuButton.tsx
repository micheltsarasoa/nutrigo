import {
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import styles from "./Menu.module.css";

export type MenuItem = {
  label: string;
  icon?: IconName;
  /** A coloured dot instead of an icon: a CSS colour. */
  dot?: string;
  hint?: string;
  disabled?: boolean;
  /** In red, after a line. */
  danger?: boolean;
  /** After a line. */
  apart?: boolean;
} & (
  | { run: () => void; menu?: undefined }
  /** Opens another menu in its place. */
  | { menu: () => Menu; run?: undefined }
);
export type Menu = { title?: string; items: MenuItem[] };

type Props = {
  className?: string;
  /** The button's name, also shown on hover. */
  label: string;
  /** `title` is a heading in the menu. */
  children: ReactNode;
} & Menu;

/** A button and its menu. The browser opens, places and closes it (popover). */
export function MenuButton({
  className,
  label,
  title,
  items,
  children,
}: Props) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [inner, setInner] = useState<Menu | null>(null);
  const shown = inner ?? { title, items };
  useEffect(() => {
    if (inner) choices(list.current!)[0]?.focus();
  }, [inner]);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        popoverTarget={id}
      >
        {children}
      </button>
      <ul
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={shown.title ?? label}
        className={`${ui.page} ${styles.menu}`}
        onToggle={(event) => {
          if (event.newState === "open")
            choices(event.currentTarget)[0]?.focus();
          else setInner(null);
        }}
        onKeyDown={move}
      >
        {shown.title && (
          <li role="presentation" className={styles.menuLabel}>
            {shown.title}
          </li>
        )}
        {shown.items.map(({ label, icon, dot, hint, ...item }) => (
          <Fragment key={label}>
            {(item.danger || item.apart) && (
              <li role="separator" className={styles.menuSep} />
            )}
            <li role="none">
              <button
                type="button"
                role="menuitem"
                className={`${styles.menuItem} ${item.danger ? styles.isDanger : ""}`}
                disabled={item.disabled}
                onClick={(event) => {
                  if (item.menu) return setInner(item.menu());
                  event.currentTarget.closest("ul")!.hidePopover();
                  item.run();
                }}
              >
                {icon && <Icon name={icon} />}
                {dot && (
                  <span
                    className={styles.menuDot}
                    style={{ background: dot }}
                  />
                )}
                <span>{label}</span>
                {hint && <small>{hint}</small>}
              </button>
            </li>
          </Fragment>
        ))}
      </ul>
    </>
  );
}

const choices = (menu: Element) => [
  ...menu.querySelectorAll<HTMLButtonElement>("button:enabled"),
];

/** ↑ ↓ Home and End move between the items; Tab closes. */
function move(event: KeyboardEvent<HTMLUListElement>) {
  const items = choices(event.currentTarget);
  const at = items.indexOf(document.activeElement as HTMLButtonElement);
  const next = {
    ArrowDown: (at + 1) % items.length,
    ArrowUp: (at - 1 + items.length) % items.length,
    Home: 0,
    End: items.length - 1,
  }[event.key];
  if (event.key === "Tab") event.currentTarget.hidePopover();
  if (next === undefined) return;
  event.preventDefault();
  items[next]!.focus();
}
