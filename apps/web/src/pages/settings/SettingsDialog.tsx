import {
  formatEUR,
  formatNumber,
  type Locale,
  Settings,
} from "@nutrigo/shared";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { useTheme } from "../../theme.ts";
import { Dialog } from "../shared/Dialog.tsx";
import hero from "../shared/hero.module.css";
import { plural } from "../shared/plural.ts";
import { useApi } from "../shared/use-api.ts";
import { type Preferences, Sources, sourcesText } from "./api.ts";
import card from "./Card.module.css";
import cards from "./Cards.module.css";
import designer from "./Designer.module.css";
import styles from "./SettingsDialog.module.css";

export type Section = "display" | "sources";
const SECTIONS: { key: Section; name: string; icon: IconName }[] = [
  { key: "display", name: "Display", icon: "globe" },
  { key: "sources", name: "Nutrition sources", icon: "database" },
];
const LOCALES: { locale: Locale; name: string; how: string }[] = [
  {
    locale: "fr-FR",
    name: "Français (France)",
    how: "Narrow space for thousands, comma for decimals, € after",
  },
  {
    locale: "en-IE",
    name: "English (Ireland)",
    how: "Comma for thousands, point for decimals, € first",
  },
];
const THEMES = { auto: "Auto", light: "Light", dark: "Dark" };

export const changesIn = (a: Preferences, b: Preferences) =>
  (["locale", "ciqual", "off"] as const).filter((key) => a[key] !== b[key]);

/** A figure of the page, to show it in each format. */
export type Example = { name: string; text: (locale: Locale) => string };

type Props = {
  start: Section;
  /** What was typed before Cancel. */
  kept: Preferences | null;
  examples: Example[];
  /** Fails when nothing could be saved. */
  onSave: (next: Preferences, before: Preferences) => Promise<void>;
  /** With what was not saved, if anything. */
  onClose: (kept?: { draft: Preferences; count: number; at: Section }) => void;
};

/** `#set-dlg` of the prototype. The settings are read again each time it opens. */
export function SettingsDialog({
  start,
  kept,
  examples,
  onSave,
  onClose,
}: Props) {
  const [section, setSection] = useState(start);
  const settings = useApi("/api/settings", Settings);
  const sources = useApi("/api/settings/nutrition-sources", Sources);
  const saved: Preferences | null = settings.data &&
    sources.data && { ...settings.data, ...sources.data };
  const failed = settings.failed || sources.failed;
  const [edited, setEdited] = useState(kept);
  const draft = saved && (edited ?? saved);
  const changes = saved && draft ? changesIn(saved, draft) : [];
  const count = changes.length;
  const [isSaving, setSaving] = useState(false);
  const [hasProblem, setProblem] = useState(false);

  const tabs = useRef<HTMLDivElement>(null);
  const goTo = (next: Section) => {
    setSection(next);
    tabs.current!.querySelector<HTMLElement>(`#stab-${next}`)!.focus();
  };
  const isLoaded = Boolean(saved);
  useEffect(() => {
    if (isLoaded)
      tabs.current!.querySelector<HTMLElement>("[aria-selected=true]")!.focus();
  }, [isLoaded]);

  const change = (next: Partial<Preferences>) =>
    setEdited({ ...draft!, ...next });
  async function save() {
    if (!saved || !draft || !count || isSaving) return;
    setSaving(true);
    setProblem(false);
    try {
      await onSave(draft, saved);
      onClose();
    } catch {
      setProblem(true);
      setSaving(false);
    }
  }
  function close() {
    if (isSaving) return;
    onClose(count && draft ? { draft, count, at: section } : undefined);
  }
  function onKeyDown(event: KeyboardEvent) {
    if (!/^Arrow(Up|Down|Left|Right)$/.test(event.key)) return;
    event.preventDefault();
    goTo(section === "display" ? "sources" : "display");
  }

  const spinner = <span className={card.spinner} aria-hidden="true" />;
  const isDirty = (key: Section) =>
    changes.some((name) => (name === "locale") === (key === "display"));
  return (
    <Dialog
      className={styles.sdlg}
      icon="settings"
      title="Settings"
      sub="Stored once in the app’s database: the laptop and the phone always agree"
      headEnd={
        count > 0 && (
          <span className={styles.sdlgChip}>
            <i />
            <span>{plural(count, "unsaved change")}</span>
          </span>
        )
      }
      footStart={
        <p
          className={`${styles.sfootSt} ${count && !isSaving ? styles.isDirty : ""}`}
          aria-live="polite"
        >
          {isSaving ? (
            <>{spinner}Saving everything…</>
          ) : failed ? (
            "Not loaded"
          ) : !saved ? (
            <>{spinner}Loading…</>
          ) : count ? (
            <>
              <b>{plural(count, "change")}</b> · Save sends every setting at
              once
            </>
          ) : (
            "No changes · Esc closes"
          )}
        </p>
      }
      cancel={
        <>
          Cancel{" "}
          <kbd className={ui.kbd} aria-hidden="true">
            Esc
          </kbd>
        </>
      }
      action={{
        label: isSaving
          ? "Saving…"
          : hasProblem
            ? "Retry save"
            : "Save settings",
        shortcut: "Control+S Meta+S",
        disabled: !count || isSaving,
      }}
      onSubmit={() => void save()}
      onClose={close}
    >
      <div className={styles.sdlgBody}>
        <div className={styles.srail}>
          <div
            ref={tabs}
            role="tablist"
            aria-orientation="vertical"
            aria-label="Settings sections"
            onKeyDown={onKeyDown}
          >
            {SECTIONS.map(({ key, name, icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                className={styles.stab}
                id={`stab-${key}`}
                aria-controls={section === key ? `sec-${key}` : undefined}
                aria-selected={section === key}
                tabIndex={section === key ? 0 : -1}
                disabled={!draft}
                onClick={() => setSection(key)}
              >
                <span className={styles.stabIc}>
                  <Icon name={icon} />
                </span>
                <span>
                  <b>{name}</b>
                  <small>
                    {!draft
                      ? "…"
                      : key === "display"
                        ? `${draft.locale} · ${formatNumber(1240, draft.locale)} · ${formatEUR(5740, draft.locale)}`
                        : sourcesText(draft)}
                  </small>
                </span>
                {isDirty(key) && <i className={styles.stabDirty} />}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.spane}>
          {hasProblem && (
            <div className={styles.serr} role="alert">
              <Icon name="alert" />
              <p>
                <b>Couldn’t save.</b> Your changes are still here.
              </p>
            </div>
          )}
          {failed ? (
            <div className={designer.lderr} role="alert">
              <span className={designer.netbanIc}>
                <Icon name="offline" />
              </span>
              <strong>Couldn’t load the settings</strong>
              <p>The server or the connection failed. Nothing was changed.</p>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnPrimary}`}
                onClick={() => {
                  settings.reload();
                  sources.reload();
                }}
              >
                <Icon name="repeat" />
                Try again
              </button>
            </div>
          ) : !draft ? (
            <div
              className={styles.sload}
              role="status"
              aria-label="Loading settings"
            >
              <div className={designer.skelRows}>
                {[54, 150, 110].map((height) => (
                  <div
                    key={height}
                    className={designer.skel}
                    style={{ height }}
                  />
                ))}
              </div>
              <div className={designer.skel} style={{ height: 300 }} />
            </div>
          ) : (
            <section
              className={styles.ssec}
              id={`sec-${section}`}
              role="tabpanel"
              aria-labelledby={`stab-${section}`}
            >
              {section === "display" ? (
                <Display
                  saved={saved!.locale}
                  locale={draft.locale}
                  examples={examples}
                  disabled={isSaving}
                  onLocale={(locale) => change({ locale })}
                />
              ) : (
                <SourcesSection
                  draft={draft}
                  disabled={isSaving}
                  onChange={change}
                />
              )}
            </section>
          )}
        </div>
      </div>
    </Dialog>
  );
}

const Head = ({ title, children }: { title: string; children: ReactNode }) => (
  <header className={styles.ssecH}>
    <h3>{title}</h3>
    <p>{children}</p>
  </header>
);

type PreviewProps = {
  icon: IconName;
  title: string;
  pill: string;
  isOn?: boolean;
  children: ReactNode;
};
/** The green block on the right. */
const Preview = ({ icon, title, pill, isOn, children }: PreviewProps) => (
  <aside className={styles.ssecSide} aria-label={title}>
    <div className={styles.pvw} data-surface="hero">
      <div className={styles.pvwH}>
        <p className={hero.eyebrow}>
          <Icon name={icon} />
          {title}
        </p>
        <span
          className={`${ui.pill} ${styles.pill} ${isOn ? styles.isOn : ""}`}
        >
          {pill}
        </span>
      </div>
      {children}
    </div>
  </aside>
);

type DisplayProps = {
  saved: Locale;
  locale: Locale;
  examples: Example[];
  disabled: boolean;
  onLocale: (locale: Locale) => void;
};

function Display({
  saved,
  locale,
  examples,
  disabled,
  onLocale,
}: DisplayProps) {
  const { theme } = useTheme();
  const isNew = locale !== saved;
  return (
    <>
      <div className={styles.ssecMain}>
        <Head title="Display">
          How numbers and money are written across NutriGo. One setting drives
          both. Words and dates stay in English.
        </Head>
        <div className={styles.setrow}>
          <div className={styles.setrowH}>
            <div>
              <b>Number and money format</b>
              <p>Used on every page, the laptop and the phone</p>
            </div>
          </div>
          <div
            className={styles.lopts}
            role="radiogroup"
            aria-label="Number and money format"
          >
            {LOCALES.map((option) => (
              <div key={option.locale} className={styles.lopt}>
                <input
                  type="radio"
                  name="locale"
                  id={`locale-${option.locale}`}
                  disabled={disabled}
                  checked={option.locale === locale}
                  onChange={() => onLocale(option.locale)}
                />
                <label htmlFor={`locale-${option.locale}`}>
                  <span className={styles.loptH}>
                    <span className={styles.loptR} aria-hidden="true" />
                    <b>{option.name}</b>
                    <code>{option.locale}</code>
                  </span>
                  <span className={styles.loptS}>
                    <span>{formatNumber(1240, option.locale)} kcal</span>
                    <span>{formatEUR(5740, option.locale)}</span>
                    <small>{option.how}</small>
                  </span>
                </label>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.setrow}>
          <div className={styles.setrowH}>
            <div>
              <b>Theme</b>
              <p>
                Light, dark or automatic lives in the sidebar. It belongs to
                this device, so it isn’t part of these settings.
              </p>
            </div>
            <span className={`${ui.pill} ${card.pillMuted}`}>
              {THEMES[theme]}
            </span>
          </div>
        </div>
      </div>
      <Preview
        icon="eye"
        title="Live preview"
        pill={isNew ? `${saved} → ${locale}` : locale}
        isOn={isNew}
      >
        <div className={styles.pvl}>
          {examples.map(({ name, text }) => (
            <div key={name}>
              <span>{name}</span>
              <span>
                {isNew && <s>{text(saved)}</s>}
                <b className={isNew ? styles.isNew : undefined}>
                  {text(locale)}
                </b>
              </span>
            </div>
          ))}
        </div>
        <p className={styles.pvwNote}>
          {isNew
            ? "After Save, the whole app switches. You can undo it."
            : "Pick the other format to compare."}
        </p>
      </Preview>
    </>
  );
}

const SOURCES = [
  {
    key: "ciqual",
    name: "CIQUAL",
    tag: "CIQUAL",
    icon: "leaf",
    text: "The ANSES French food composition table: about 3 500 generic foods, bundled in the database.",
    tags: ["Works offline", "Raw ingredients", "ANSES"],
    tagIcon: "offline",
    label: "Search CIQUAL",
    tab: "By name, in French",
    tile: styles.isCiqual,
    look: styles.srcCiqual,
    page: cards.srcCiqual,
  },
  {
    key: "off",
    name: "Open Food Facts",
    tag: "OFF",
    icon: "barcode",
    text: "Branded and barcoded products from the live, open database. Needs a connection.",
    tags: ["Live", "Barcodes", "ODbL"],
    tagIcon: "cloud",
    label: "Search Open Food Facts",
    tab: "By barcode or by name",
    tile: styles.isOff,
    look: styles.srcOff,
    page: cards.srcOff,
  },
] as const;

type SourcesProps = {
  draft: Preferences;
  disabled: boolean;
  onChange: (next: Partial<Preferences>) => void;
};

function SourcesSection({ draft, disabled, onChange }: SourcesProps) {
  const on = SOURCES.filter(({ key }) => draft[key]);
  return (
    <>
      <div className={styles.ssecMain}>
        <Head title="Nutrition sources">
          What the ingredient import searches. Each source that is on has its
          own tab in the Import window.
        </Head>
        {SOURCES.map((source) => (
          <div key={source.key} className={styles.setrow}>
            <div className={styles.srcrow}>
              <span className={`${styles.srcrowIc} ${source.tile}`}>
                <Icon name={source.icon} />
              </span>
              <div>
                <b>
                  {source.name}{" "}
                  <span className={`${ui.src} ${source.page}`}>
                    {source.tag}
                  </span>
                </b>
                <p>{source.text}</p>
                <div className={styles.tags}>
                  {source.tags.map((tag, i) => (
                    <span key={tag} className={styles.tagx}>
                      {i === 0 && <Icon name={source.tagIcon} />}
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <label className={styles.swbig}>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={source.label}
                  disabled={disabled}
                  checked={draft[source.key]}
                  onChange={(event) =>
                    onChange({ [source.key]: event.target.checked })
                  }
                />
              </label>
            </div>
          </div>
        ))}
        {!on.length && (
          <p className={styles.manualhint}>
            <Icon name="alert" />
            <span>
              Both off: the Import window searches nothing. You can still{" "}
              <b>add an ingredient by hand</b>.
            </span>
          </p>
        )}
        <p className={styles.credit}>
          Adding by hand is always available. Credits in the Import window: Open
          Food Facts · CIQUAL (ANSES).
        </p>
      </div>
      <Preview
        icon="search"
        title="Import preview"
        pill={plural(on.length, "tab")}
      >
        {on.length ? (
          <ul className={styles.sres}>
            {on.map(({ key, name, tag, tab, look }, i) => (
              <li key={key} className={styles.sr}>
                <span className={styles.srRk}>{i + 1}</span>
                <span className={styles.srB}>
                  <b>{name}</b>
                  <small>{tab}</small>
                </span>
                <span className={styles.srE}>
                  <span className={`${ui.src} ${styles.src} ${look}`}>
                    {tag}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.manual}>
            <strong>By hand only</strong>
            <p>Both sources are off, so there is nothing to search.</p>
            <button
              type="button"
              className={styles.manualLink}
              onClick={() => onChange({ ciqual: true })}
            >
              Turn CIQUAL back on
            </button>
          </div>
        )}
      </Preview>
    </>
  );
}
