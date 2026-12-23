import type { Locale, Macros, Targets } from "@nutrigo/shared";
import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useLocale, useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import sidebar from "../../shell/Sidebar.module.css";
import { addDays, dayName, shortDate } from "../shared/dates.ts";
import { plural } from "../shared/plural.ts";
import hero from "../shared/hero.module.css";
import { MACROS } from "../shared/SplitBar.tsx";
import card from "./Card.module.css";
import styles from "./Cards.module.css";
import type { Diagnostics } from "./api.ts";
import { dayOf, timeOf } from "./History.tsx";
import { PageCard } from "./PageCard.tsx";
import { HERO_COLOUR } from "./TargetRing.tsx";

const small = `${ui.btn} ${ui.btnGhost} ${ui.btnSm}`;

type SettingsCardProps = {
  sources: { ciqual: boolean; off: boolean } | null;
  onOpen: () => void;
  onSources: () => void;
};

export function SettingsCard({
  sources,
  onOpen,
  onSources,
}: SettingsCardProps) {
  const locale = useLocale();
  const number = useNumber();
  const money = useEUR();
  const row = (
    icon: IconName,
    name: string,
    detail: ReactNode,
    onEdit: () => void,
  ) => (
    <div className={styles.srow}>
      <span className={styles.srowIc}>
        <Icon name={icon} />
      </span>
      <span className={styles.srowB}>
        <b>{name}</b>
        <span>{detail}</span>
      </span>
      <button
        type="button"
        className={small}
        aria-label={`Edit ${name}`}
        onClick={onEdit}
      >
        Edit
      </button>
    </div>
  );
  const on = [
    sources?.ciqual && { name: "CIQUAL", look: styles.srcCiqual },
    sources?.off && { name: "OFF", look: styles.srcOff },
  ].filter((source) => source !== false && source !== undefined);
  return (
    <PageCard
      icon="settings"
      title="Settings"
      sub="App-wide, the same on the laptop and the phone"
      side={
        <button type="button" className={small} onClick={onOpen}>
          Open <span className={ui.srOnly}>the settings</span>
          <kbd className={ui.kbd} aria-hidden="true">
            S
          </kbd>
        </button>
      }
    >
      {row(
        "globe",
        "Display",
        `${locale} · ${number(1240)} kcal · ${money(5740)}`,
        onOpen,
      )}
      {row(
        "database",
        "Nutrition sources",
        <>
          {on.map((source) => (
            <span
              key={source.name}
              className={`${ui.src} ${styles.src} ${source.look}`}
            >
              {source.name}
            </span>
          ))}
          {sources &&
            (on.length === 2
              ? "one tab each in Import"
              : on.length
                ? "only"
                : "Both off · manual entry only")}
        </>,
        onSources,
      )}
    </PageCard>
  );
}

type TodayCardProps = {
  today: string;
  saved: Targets | null;
  /** Null while they load. */
  eaten: Macros | null;
  planned: Macros | null;
  onSet: () => void;
  onClear: () => void;
  /** Null without an older version. */
  onRestore: (() => void) | null;
};

/** What the Today page shows with the saved targets. */
export function TodayCard({
  today,
  saved,
  eaten,
  planned,
  onSet,
  onClear,
  onRestore,
}: TodayCardProps) {
  const number = useNumber();
  const whole = (n = 0) => number(Math.round(n));
  const turn = 2 * Math.PI * 48;
  const share = (value = 0, goal?: number | null) =>
    goal ? Math.min(value / goal, 1) : 0;
  return (
    <PageCard
      icon="today"
      title="On the Today page"
      sub={`${shortDate(today)}, ${saved ? "with the saved targets" : "without targets"}`}
    >
      {saved ? (
        <div className={styles.tdy} data-surface="hero">
          <div className={styles.tdyRing}>
            <svg viewBox="0 0 118 118" aria-hidden="true">
              <circle className={styles.oTrk} cx="59" cy="59" r="48" />
              <circle
                className={styles.rK}
                cx="59"
                cy="59"
                r="48"
                style={{
                  strokeDasharray: `${share(eaten?.kcal, saved.kcal) * turn} ${turn}`,
                }}
              />
            </svg>
            <span className={styles.tdyMid}>
              <b>{whole(Math.max(0, saved.kcal - (eaten?.kcal ?? 0)))}</b>
              <small>kcal left</small>
            </span>
          </div>
          <div className={styles.tdyB}>
            <p className={`${hero.eyebrow} ${styles.eyebrow}`}>
              <span>Today</span>
              <span>
                {whole(eaten?.kcal)} / {number(saved.kcal)}
              </span>
            </p>
            <div className={styles.tdyM}>
              {MACROS.map(({ key, name }) => (
                <div
                  key={key}
                  style={{ "--c": HERO_COLOUR[key] } as CSSProperties}
                >
                  <span>{name}</span>
                  <i>
                    <s
                      style={{
                        width: `${share(eaten?.[key], saved[key]) * 100}%`,
                      }}
                    />
                  </i>
                  <em>
                    {whole(eaten?.[key])}
                    {saved[key] != null && ` / ${number(saved[key])}`} g
                  </em>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className={`${styles.tdy} ${styles.isEmpty}`} data-surface="hero">
          <div className={styles.tdyB}>
            <p className={`${hero.eyebrow} ${styles.eyebrow}`}>
              <span>Today · totals only</span>
              <span>no ring</span>
            </p>
            <div className={styles.tdyTot}>
              <div>
                <b>{whole(eaten?.kcal)}</b>
                <small>kcal eaten</small>
              </div>
              <div>
                <b>{whole(planned?.kcal)}</b>
                <small>planned</small>
              </div>
              <div>
                <b>{whole(eaten?.protein)} g</b>
                <small>protein</small>
              </div>
            </div>
            <div className={styles.tdyCta}>
              <p>
                <b>No daily targets yet.</b> Set them to see what’s left.
              </p>
              <button type="button" className={hero.insightBtn} onClick={onSet}>
                Set targets
              </button>
            </div>
          </div>
        </div>
      )}
      <div className={styles.ac6Acts}>
        {saved ? (
          <>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnDangerText} ${ui.btnSm}`}
              onClick={onClear}
            >
              <Icon name="trash" />
              Clear targets
            </button>
            <span className={`${card.pcardS} ${styles.hint}`}>
              Undo is one click away
            </span>
          </>
        ) : (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnSoft} ${ui.btnSm}`}
            disabled={!onRestore}
            onClick={() => onRestore?.()}
          >
            <Icon name="history" />
            Restore the last targets
          </button>
        )}
      </div>
    </PageCard>
  );
}

export const megabytes = (bytes: number, locale: Locale) =>
  `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1e6)} MB`;
export const backupBytes = ({ backups }: Diagnostics) =>
  backups.reduce((sum, { bytes }) => sum + bytes, 0);

type AboutProps = {
  /** Null while they load. */
  facts: Diagnostics | null;
  failed: boolean;
  today: string;
  onDiagnostics: () => void;
  onHowToRestore: () => void;
};

export function About({
  facts,
  failed,
  today,
  onDiagnostics,
  onHowToRestore,
}: AboutProps) {
  const locale = useLocale();
  const number = useNumber();
  const money = useEUR();
  const backups = facts?.backups ?? [];
  const [latest] = backups;
  const latestDay =
    latest &&
    (latest.date === today
      ? dayName(latest.date, today)
      : shortDate(latest.date));
  const saved = new Set(backups.map(({ date }) => date));
  const missing = failed ? "Couldn’t load" : "Loading…";
  const rows: [string, ReactNode][] = [
    ["App", "Hono API + SQLite · one Docker image"],
    [
      "Version",
      facts
        ? facts.version +
          (facts.builtAt ? ` · built ${shortDate(dayOf(facts.builtAt))}` : "")
        : missing,
    ],
    [
      "Database",
      facts ? (
        <>
          <code>{facts.database.file}</code> ·{" "}
          {megabytes(facts.database.bytes, locale)}
        </>
      ) : (
        missing
      ),
    ],
    [
      "Latest backup",
      latest ? (
        <>
          {latestDay}, {timeOf(latest.savedAt)} · <code>{latest.date}.db</code>
        </>
      ) : facts ? (
        "None yet"
      ) : (
        missing
      ),
    ],
    [
      "Kept",
      facts
        ? `${plural(backups.length, "backup")} · ${megabytes(backupBytes(facts), locale)}`
        : missing,
    ],
    ["Format", `${locale} · ${number(1240)} kcal · ${money(5740)}`],
  ];
  return (
    <section
      className={`${card.pcard} ${styles.about}`}
      aria-labelledby="about-title"
    >
      <div className={styles.aboutCol}>
        <div className={styles.aboutTop}>
          <svg
            className={`${sidebar.brandMark} ${styles.brandMark}`}
            viewBox="0 0 36 36"
            aria-hidden="true"
          >
            <rect width="36" height="36" rx="11" />
            <path d="M18 8.5a9.5 9.5 0 1 1-9.1 6.8" />
            <circle cx="8.9" cy="15.3" r="2.6" />
          </svg>
          <div>
            <h2 className={styles.aboutH} id="about-title">
              About this app
            </h2>
            <b>NutriGo {facts?.version}</b>
            <span>Personal PWA · desktop-first until 1.0</span>
          </div>
        </div>
        <p className={styles.nofeat}>
          <Icon name="lock" />
          <span>
            Single user by design: no login, no account. The app is protected at
            the edge (Tailscale or Cloudflare Access). API keys live in the
            server’s env, never here.
          </span>
        </p>
      </div>
      <dl className={styles.facts2}>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.aboutCol}>
        <p className={styles.aboutLbl}>Backups · last 30 days</p>
        <div className={styles.bkdots} aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => {
            const day = addDays(today, i - 29);
            return (
              <i
                key={day}
                title={shortDate(day)}
                className={
                  !saved.has(day)
                    ? styles.isMissing
                    : day === latest?.date
                      ? styles.isLast
                      : undefined
                }
                style={{ "--o": (i + 1) / 30 } as CSSProperties}
              />
            );
          })}
        </div>
        <div className={styles.bkax} aria-hidden="true">
          <span>30 days ago</span>
          <span>{backups.length} kept</span>
          <span>Today</span>
        </div>
        <div className={styles.aboutActs}>
          <button type="button" className={small} onClick={onDiagnostics}>
            <Icon name="copy" />
            Copy diagnostics
          </button>
          <button type="button" className={small} onClick={onHowToRestore}>
            <Icon name="database" />
            How to restore
          </button>
        </div>
      </div>
    </section>
  );
}
