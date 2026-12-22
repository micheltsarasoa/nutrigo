// SPEC-004 AC-7: one card form for the daily targets. GET answers 200 null until saved.
import { isoWeekOf, NutritionSources, type Targets } from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { Button } from "../design-system/atoms/Button/index.ts";
import { Select } from "../design-system/atoms/Select/index.ts";
import { ActionList } from "../design-system/molecules/ActionList/index.ts";
import { PageHeader } from "../design-system/molecules/PageHeader/index.ts";
import { TargetsForm } from "../design-system/organisms/TargetsForm/index.ts";
import styles from "./TargetsPage.module.css";
import { useTheme, type Theme } from "../theme.ts";

type TargetVersion = Targets & { id: number; savedAt: string };
const jsonHeaders = { "content-type": "application/json" };

type Props = {
  onTargetsChange?: (targets: Targets) => void;
  /** Opens the number and money format dialog. */
  onSettings?: () => void;
  settingsOpen?: boolean;
};

export function TargetsPage({
  onTargetsChange,
  onSettings,
  settingsOpen = false,
}: Props = {}) {
  const { theme, setTheme } = useTheme();
  const [diagnostics, setDiagnostics] = useState<string>();
  // undefined: loading; null: nothing saved yet.
  const [targets, setTargets] = useState<Targets | null | undefined>();
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const [history, setHistory] = useState<TargetVersion[]>();
  const [historyError, setHistoryError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [sources, setSources] = useState<NutritionSources>();
  const [sourceStatus, setSourceStatus] = useState("");
  const [week, setWeek] = useState<
    {
      date: string;
      planned: { kcal: number };
      eaten: { kcal: number };
      isPast: boolean;
    }[]
  >();
  const [weekError, setWeekError] = useState(false);

  async function copyDiagnostics() {
    try {
      const result = await fetch("/api/settings/diagnostics");
      if (!result.ok) throw new Error();
      const info = (await result.json()) as {
        version: string;
        backups: string[];
        database: string;
      };
      const text = [
        `NutriGo ${info.version}`,
        `Theme: ${theme}`,
        `Database: ${info.database}`,
        `Latest backup: ${info.backups[0] ?? "none"}`,
        `Backups available: ${info.backups.length}`,
      ].join("\n");
      setDiagnostics(text);
      await navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      setDiagnostics("Couldn’t load diagnostics.");
    }
  }

  async function loadHistory() {
    setHistoryError(false);
    try {
      const res = await fetch("/api/targets/history");
      if (!res.ok) throw new Error();
      setHistory((await res.json()) as TargetVersion[]);
    } catch {
      setHistoryError(true);
    }
  }

  async function loadSources() {
    setSourceStatus("");
    try {
      const res = await fetch("/api/settings/nutrition-sources");
      if (!res.ok) throw new Error();
      setSources(NutritionSources.parse(await res.json()));
    } catch {
      setSourceStatus("Couldn’t load the nutrition sources.");
    }
  }

  async function saveSources() {
    const res = await fetch("/api/settings/nutrition-sources", {
      method: "PUT",
      headers: jsonHeaders,
      body: JSON.stringify(sources),
    }).catch(() => null);
    setSourceStatus(
      res?.ok
        ? "Nutrition sources saved."
        : "Couldn’t save the nutrition sources.",
    );
  }

  async function loadWeek() {
    setWeekError(false);
    try {
      const key = isoWeekOf(new Date().toLocaleDateString("en-CA"));
      const res = await fetch(`/api/nutrition/week/${key}`);
      if (!res.ok) throw new Error();
      setWeek(((await res.json()) as { days: NonNullable<typeof week> }).days);
    } catch {
      setWeekError(true);
    }
  }

  async function restore(id: number) {
    if (saving || !confirm("Restore this version as your current targets?"))
      return;
    setSaving(true);
    try {
      const res = await fetch(`/api/targets/history/${id}/restore`, {
        method: "POST",
      });
      if (!res.ok) throw new Error();
      const restored = (await res.json()) as Targets;
      setTargets(restored);
      onTargetsChange?.(restored);
      setRevision((n) => n + 1);
      setSaved(true);
      setError(undefined);
      await loadHistory();
    } catch {
      setError("Couldn’t restore this version. Try again.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/targets", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setTargets((await res.json()) as Targets | null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, []);

  async function save(next: Targets) {
    setSaving(true);
    setSaved(false);
    setError(undefined);
    try {
      const res = await fetch("/api/targets", {
        method: "PUT",
        headers: jsonHeaders,
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error();
      const updated = (await res.json()) as Targets;
      setTargets(updated);
      onTargetsChange?.(updated);
      setSaved(true);
      if (history) void loadHistory();
    } catch {
      setError(
        "Couldn’t save the targets. Check the connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.page}>
      <PageHeader
        title="Targets & settings"
        subtitle={
          targets ? `Daily targets · ${targets.kcal} kcal` : "Daily targets"
        }
      >
        <Button
          variant="ghost"
          icon="sliders"
          aria-haspopup="dialog"
          aria-expanded={settingsOpen}
          onClick={onSettings}
        >
          Settings
        </Button>
      </PageHeader>
      {loadError ? (
        <p role="alert" className={styles.message}>
          Couldn’t load your targets. Check the connection and reload the page.
        </p>
      ) : targets === undefined ? (
        <p role="status" className={styles.message}>
          Loading…
        </p>
      ) : (
        <div className={styles.layout}>
          <div className={styles.editor}>
            <TargetsForm
              key={revision}
              advanced
              initial={targets ?? undefined}
              onSave={save}
              saving={saving}
              error={error}
            />
            {saved && (
              <p role="status" className={styles.message}>
                Targets saved.
              </p>
            )}
          </div>
          <aside
            className={styles.panels}
            aria-label="Target history and settings"
          >
            <details
              onToggle={(event) => {
                if (event.currentTarget.open && !history) void loadHistory();
              }}
            >
              <summary>Target history</summary>
              {historyError ? (
                <Button variant="ghost" onClick={loadHistory}>
                  Retry loading history
                </Button>
              ) : !history ? (
                <p>Loading history…</p>
              ) : !history.length ? (
                <p>No saved versions yet.</p>
              ) : (
                <ActionList
                  items={history.map((v) => ({
                    id: String(v.id),
                    label: `Restore ${v.kcal} kcal`,
                    detail: new Date(v.savedAt).toLocaleString(),
                    run: () => void restore(v.id),
                  }))}
                />
              )}
            </details>
            <details
              onToggle={(event) => {
                if (event.currentTarget.open && !week) void loadWeek();
              }}
            >
              <summary>Compare with this week</summary>
              {weekError ? (
                <Button variant="ghost" onClick={loadWeek}>
                  Retry loading the week
                </Button>
              ) : week ? (
                <table>
                  <caption>Daily energy and saved target</caption>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Consumed or planned</th>
                      <th>Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {week.map((d) => (
                      <tr key={d.date}>
                        <th scope="row">{d.date}</th>
                        <td>
                          {Math.round(d.isPast ? d.eaten.kcal : d.planned.kcal)}{" "}
                          kcal
                        </td>
                        <td>{targets ? `${targets.kcal} kcal` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p>Loading the week…</p>
              )}
            </details>
            <details
              onToggle={(event) => {
                if (event.currentTarget.open && !sources) void loadSources();
              }}
            >
              <summary>Nutrition sources</summary>
              {sources && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveSources();
                  }}
                >
                  <p>
                    <label>
                      <input
                        type="checkbox"
                        checked={sources.ciqual}
                        onChange={(event) =>
                          setSources({
                            ...sources,
                            ciqual: event.target.checked,
                          })
                        }
                      />{" "}
                      CIQUAL (ANSES)
                    </label>
                  </p>
                  <p>
                    <label>
                      <input
                        type="checkbox"
                        checked={sources.off}
                        onChange={(event) =>
                          setSources({ ...sources, off: event.target.checked })
                        }
                      />{" "}
                      Open Food Facts
                    </label>
                  </p>
                  <Button type="submit">Save nutrition sources</Button>
                </form>
              )}
              {sourceStatus && <p role="status">{sourceStatus}</p>}
            </details>
            <Select
              label="Theme on this device"
              value={theme}
              onChange={(event) => setTheme(event.target.value as Theme)}
              options={[
                { value: "auto", text: "Automatic" },
                { value: "light", text: "Light" },
                { value: "dark", text: "Dark" },
              ]}
            />
            <Button variant="ghost" onClick={() => void copyDiagnostics()}>
              Copy diagnostics
            </Button>
            {diagnostics && <pre role="status">{diagnostics}</pre>}
          </aside>
        </div>
      )}
    </main>
  );
}
