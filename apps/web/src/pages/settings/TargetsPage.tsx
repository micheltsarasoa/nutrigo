import {
  formatEUR,
  formatNumber,
  isoWeekOf,
  type Locale,
  type Targets,
} from "@nutrigo/shared";
import { type CSSProperties, useContext, useEffect, useState } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useLocale, useNumber } from "../../locale.tsx";
import { guardLeaving } from "../../router.ts";
import { NAV } from "../../shell/nav.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import { useTheme } from "../../theme.ts";
import { CopyDialog } from "../shared/CopyDialog.tsx";
import { fullDate, shortDate, weekNumberOf } from "../shared/dates.ts";
import type { MenuItem } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import page from "../shared/Page.module.css";
import { Toasts } from "../shared/Toasts.tsx";
import bar from "../shared/TopBar.module.css";
import {
  BarButton,
  PageTitle,
  SearchButton,
  TopBar,
} from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useStored } from "../shared/use-stored.ts";
import { useToasts } from "../shared/use-toasts.ts";
import {
  clearTargets,
  deleteVersion,
  Diagnostics,
  type Preferences,
  putVersionBack,
  SavedTargets,
  savePreferences,
  saveTargets,
  Sources,
  sourcesText,
  type Version,
  Versions,
  Week,
} from "./api.ts";
import card from "./Card.module.css";
import {
  About,
  backupBytes,
  megabytes,
  SettingsCard,
  TodayCard,
} from "./Cards.tsx";
import { Designer } from "./Designer.tsx";
import {
  balanced,
  balanceOf,
  changesOf,
  type Draft,
  draftOf,
  draftWith,
  isDirty,
  type Key,
  KEYS,
  type Mode,
  PRESETS,
  type Preview,
  problemOf,
  retyped,
  targetsOf,
  typed,
  type Values,
  valuesOf,
} from "./draft.ts";
import { dayOf, History, timeOf } from "./History.tsx";
import { Impact, kcalDays } from "./Impact.tsx";
import { Presets } from "./Presets.tsx";
import { ProteinPerKg, weightOf } from "./ProteinPerKg.tsx";
import { targetCommands } from "./commands.tsx";
import { LeaveDialog } from "./LeaveDialog.tsx";
import { SaveBar } from "./SaveBar.tsx";
import {
  changesIn,
  type Example,
  type Section,
  SettingsDialog,
} from "./SettingsDialog.tsx";

type Props = {
  onTargetsChange: (targets: Targets | null) => void;
  onLocale: (locale: Locale) => void;
  /** The part of the Settings window on screen. Null: it is closed. */
  settingsAt: Section | null;
  onSettings: (section: Section | null) => void;
};
/** `from`: "the Lean cut preset". */
type Edit = Draft & { from: string | null };

const restoredFrom = (version?: Version) =>
  version && `Restored from ${shortDate(dayOf(version.savedAt))}`;

/** The daily targets, and the settings of the app. */
export function TargetsPage({
  onTargetsChange,
  onLocale,
  settingsAt,
  onSettings,
}: Props) {
  const today = new Date().toLocaleDateString("en-CA");
  const isoWeek = isoWeekOf(today);
  const loaded = useApi("/api/targets", SavedTargets);
  const history = useApi("/api/targets/history", Versions);
  const week = useApi(`/api/nutrition/week/${isoWeek}`, Week);
  const sources = useApi("/api/settings/nutrition-sources", Sources);
  const number = useNumber();
  const locale = useLocale();
  const money = useEUR();
  const about = useApi("/api/settings/diagnostics", Diagnostics);
  const versions = history.data;
  const { toasts, say, closeToast } = useToasts();

  /** Undefined until something is saved here. */
  const [latest, setLatest] = useState<Targets | null>();
  const saved = latest === undefined ? (loaded.data?.targets ?? null) : latest;
  const phase = loaded.data ? "ready" : loaded.failed ? "failed" : "loading";
  const isReady = phase === "ready";

  const [storedMode, setMode] = useStored("nutrigo.targets.mode", "g");
  const mode: Mode = storedMode === "pct" ? "pct" : "g";
  /** Null: nothing was changed since the last save. */
  const [edit, setEdit] = useState<Edit | null>(null);
  const draft = edit ?? draftOf(saved, mode);
  const dirty = isReady && isDirty(draft, saved);
  const [preview, setPreview] = useState<Preview | null>(null);
  const shown = preview?.values ?? draft.values;
  const [weight, setWeight] = useState("");

  /** The fields that were left: only they show their problem, before a save is refused. */
  const [left, setLeft] = useState<ReadonlySet<Key>>(new Set());
  const [refused, setRefused] = useState(false);
  const allProblems = KEYS.flatMap((key) => {
    const problem = problemOf(key, draft.text[key], mode, number);
    return problem ? [[key, problem] as const] : [];
  });
  const problems = Object.fromEntries(
    allProblems.filter(([key]) => refused || left.has(key)),
  );
  const [isSaving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  /** The page asked for while the draft isn't saved. */
  const [leaving, setLeaving] = useState<{ to: string; go: () => void }>();
  useEffect(
    () =>
      dirty ? guardLeaving((to, go) => setLeaving({ to, go })) : undefined,
    [dirty],
  );
  const { theme } = useTheme();
  /** The text the browser refused to copy. */
  const [toCopy, setToCopy] = useState<{ title: string; text: string }>();
  async function copy(title: string, text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      say(message, "copy");
    } catch {
      setToCopy({ title, text });
    }
  }

  function change(next: Edit | null) {
    setEdit(next);
    setPreview(null);
    setLeft(new Set());
    setRefused(false);
    setFailure(null);
  }
  /** Values that were not typed: from a button. */
  function fill(values: Values, from = edit?.from ?? null) {
    change({ ...draftWith(values, mode), from });
  }
  const undoTo = (before: Edit | null) => () => change(before);

  function onType(key: Key, text: string, isLeft = false) {
    setEdit({ ...typed(draft, key, text, mode), from: edit?.from ?? null });
    setFailure(null);
    if (isLeft) setLeft(new Set([...left, key]));
  }
  function onMode(next: Mode) {
    setMode(next);
    setPreview(null);
    if (edit) setEdit({ ...retyped(edit, next), from: edit.from });
    say(
      next === "g"
        ? "Macros in grams"
        : "Macros as a share of kcal · grams follow the calories",
      "percent",
    );
  }
  function discard() {
    change(null);
    say("Draft discarded · back to the saved targets", "undo", undoTo(edit));
  }
  const previewPreset = (preset: (typeof PRESETS)[number]) =>
    setPreview({ ...preset, from: `the ${preset.name} preset` });
  function apply() {
    if (!preview) return;
    fill(preview.values, preview.from);
    say(
      `**${preview.name}** is in the draft · save to keep it`,
      "spark",
      undoTo(edit),
    );
  }
  function balance() {
    const next = balanced(draft.values);
    fill(next);
    say(
      `Balanced: carbs **${number(next.carbs)} g**, fat **${number(next.fat)} g**, protein ${number(next.protein)} g`,
      "balance",
      undoTo(edit),
    );
  }
  function useMacros() {
    const kcal = Math.round(balanceOf(draft.values).macroKcal / 10) * 10;
    fill({ ...draft.values, kcal });
    say(
      `Calories set to **${number(kcal)} kcal** to match the macros`,
      "kcal",
      undoTo(edit),
    );
  }

  /** Saves with `send`, and offers to go back. */
  async function store(
    send: () => Promise<Targets | null>,
    message: string,
    icon: IconName,
    canUndo = true,
  ) {
    const undo = () =>
      saved ? saveTargets(saved, restoredFrom(versions?.[0])) : clearTargets();
    setSaving(true);
    setFailure(null);
    try {
      const next = await send();
      setLatest(next);
      onTargetsChange(next);
      change(null);
      history.reload();
      say(
        message,
        icon,
        canUndo ? () => void store(undo, "Undone", "undo", false) : undefined,
      );
      return true;
    } catch {
      setFailure("Your draft is kept: try again.");
      say("Couldn’t save the targets", "alert", undefined, {
        label: "Retry",
        run: () => void store(send, message, icon, canUndo),
      });
      return false;
    } finally {
      setSaving(false);
    }
  }
  async function save(then?: () => void) {
    if (allProblems.length) {
      setRefused(true);
      document.getElementById(`target-${allProblems[0]![0]}`)?.focus();
      return;
    }
    const next = targetsOf(draft.values);
    const isSaved = await store(
      () =>
        saveTargets(
          next,
          edit?.from ? `From ${edit.from}` : "Edited on this page",
        ),
      `Targets saved · **${number(next.kcal)} kcal** · Today is up to date`,
      "check",
    );
    if (isSaved) then?.();
  }
  function restore(version: Version) {
    const { targets, savedAt } = version;
    if (!targets) return;
    void store(
      () => saveTargets(targets, restoredFrom(version)),
      `Restored the targets from **${shortDate(dayOf(savedAt))}** · ${number(targets.kcal)} kcal`,
      "history",
    );
  }
  const clear = () =>
    void store(
      clearTargets,
      "Targets cleared · Today now shows totals only",
      "trash",
    );

  async function remove(version: Version) {
    const when = shortDate(dayOf(version.savedAt));
    try {
      await deleteVersion(version);
      say(`Deleted the version from **${when}**`, "trash", () => {
        void putVersionBack(version)
          .then(
            () => say("Undone", "undo"),
            () => say("Couldn’t put the version back", "alert"),
          )
          .finally(history.reload);
      });
    } catch {
      say("Couldn’t delete the version", "alert");
    }
    history.reload();
  }

  const settings: Preferences | null = sources.data && {
    locale,
    ...sources.data,
  };
  /** What was chosen before Cancel. */
  const [kept, setKept] = useState<Preferences | null>(null);
  function openSettings(section: Section, draft: Preferences | null = null) {
    setKept(draft);
    onSettings(section);
  }
  async function saveSettings(
    next: Preferences,
    before: Preferences,
    message?: string,
  ) {
    try {
      await savePreferences(next, before);
    } finally {
      sources.reload();
    }
    onLocale(next.locale);
    const changes = changesIn(before, next);
    const said = [
      changes.includes("locale") &&
        `**${next.locale}**: ${formatNumber(1240, next.locale)} kcal · ${formatEUR(5740, next.locale)}`,
      (changes.includes("ciqual") || changes.includes("off")) &&
        sourcesText(next),
    ].filter(Boolean);
    say(
      message ?? `Settings saved · ${said.join(" · ")}`,
      "settings",
      message
        ? undefined
        : () => saveNow(before, next, "Settings back as they were"),
    );
  }
  /** Without the window. */
  const saveNow = (next: Preferences, before: Preferences, message?: string) =>
    void saveSettings(next, before, message).catch(() =>
      say("Couldn’t save the settings", "alert"),
    );

  const targetsText = (targets: Targets) =>
    `${targets.kcal} kcal · carbs ${targets.carbs ?? "–"} g · protein ${targets.protein ?? "–"} g · fat ${targets.fat ?? "–"} g`;
  function copyDiagnostics() {
    const now = new Date().toISOString();
    const file = about.data;
    const text = [
      `NutriGo ${file?.version ?? "?"} · diagnostics`,
      `Time: ${fullDate(today)} ${timeOf(now)}`,
      `Format: ${locale} (${number(1240)} kcal · ${money(5740)})`,
      `Nutrition sources: ${sources.data ? sourcesText(sources.data) : "not loaded"}`,
      `Targets: ${saved ? targetsText(saved) : "not set"} · ${plural(versions?.length ?? 0, "version")}`,
      `Unsaved draft: ${dirty ? "yes" : "no"}`,
      `Theme: ${theme}`,
      `Window: ${innerWidth}×${innerHeight} @${devicePixelRatio}x`,
      `Database: ${file ? `${(file.database.bytes / 1e6).toFixed(1)} MB` : "not loaded"}`,
      `Backups: ${file?.backups.length ?? 0} · latest ${file?.backups[0]?.date ?? "none"}`,
      `Browser: ${navigator.userAgent}`,
      "No personal data, no API keys.",
    ].join("\n");
    void copy(
      "Copy diagnostics",
      text,
      "Diagnostics copied · paste them in an issue",
    );
  }

  const menuOf = (version: Version, isCurrent: boolean): MenuItem[] => {
    const name = `${shortDate(dayOf(version.savedAt))} targets`;
    const isCleared = !version.targets;
    return [
      {
        label: "Preview in the designer",
        icon: "open",
        disabled: isCleared,
        run: () =>
          setPreview({
            name,
            from: `the ${name}`,
            values: valuesOf(version.targets),
          }),
      },
      {
        label: "Restore these targets",
        icon: "undo",
        disabled: isCurrent || isCleared,
        run: () => restore(version),
      },
      {
        label: "Copy as text",
        icon: "copy",
        disabled: isCleared,
        run: () =>
          void copy(
            "Copy the targets",
            `${fullDate(dayOf(version.savedAt))}: ${targetsText(version.targets!)}`,
            "Targets copied",
          ),
      },
      {
        label: isCurrent ? "Delete (it’s the current one)" : "Delete",
        icon: "trash",
        danger: true,
        disabled: isCurrent,
        run: () => void remove(version),
      },
    ];
  };

  const lastVersion = versions?.find(({ targets }) => targets);
  const now = week.data?.days.find(({ date }) => date === today);
  function goToFields() {
    const field = document.getElementById("target-kcal") as HTMLInputElement;
    field?.focus();
    field?.select();
  }
  const restoreLast = lastVersion ? () => restore(lastVersion) : null;

  const { setPageCommands } = useContext(PaletteContext);
  useEffect(() => {
    setPageCommands((query) =>
      targetCommands(query, {
        isReady,
        isDirty: dirty,
        values: draft.values,
        mode,
        saved,
        versions: versions ?? [],
        settings,
        number,
        onKcal(kcal) {
          fill(typed(draft, "kcal", String(kcal), mode).values);
          say(`Calories set to **${number(kcal)} kcal**`, "kcal", undoTo(edit));
        },
        onSave: () => void save(),
        onDiscard: discard,
        // Once the palette is closed.
        onFields: () => requestAnimationFrame(goToFields),
        onMode,
        onBalance: balance,
        onPreset: previewPreset,
        onRestore: restore,
        onClear: clear,
        onSettings: openSettings,
        onChange: (next) =>
          settings && saveNow({ ...settings, ...next }, settings),
        onDiagnostics: copyDiagnostics,
      }),
    );
    return () => setPageCommands(null);
  });

  const days = week.data?.days;
  const examples: Example[] = [
    ...(now
      ? [
          {
            name: "Eaten today",
            text: (locale: Locale) =>
              `${formatNumber(now.eaten.kcal, locale)} kcal`,
          },
        ]
      : []),
    {
      name: "Daily target",
      text: (locale) =>
        saved ? `${formatNumber(saved.kcal, locale)} kcal` : "not set",
    },
    { name: "A price", text: (locale) => formatEUR(5740, locale) },
    ...(days
      ? [
          {
            name: `Protein, week ${weekNumberOf(isoWeek)}`,
            text: (locale: Locale) =>
              `${formatNumber(
                kcalDays(days).reduce((sum, { protein }) => sum + protein, 0),
                locale,
              )} g`,
          },
        ]
      : []),
    ...(about.data
      ? [
          {
            name: "Backups",
            text: (locale: Locale) =>
              megabytes(backupBytes(about.data!), locale),
          },
        ]
      : []),
  ];
  return (
    <main
      className={ui.page}
      // The messages stay above the bar.
      style={{ "--dock-h": "62px" } as CSSProperties}
    >
      <TopBar>
        <PageTitle title="Targets & settings">
          {!isReady
            ? "Daily targets"
            : saved
              ? `Saved ${lastVersion ? `${shortDate(dayOf(lastVersion.savedAt))} ` : ""}· ${number(saved.kcal)} kcal a day`
              : "No daily targets set"}
        </PageTitle>
        <div className={`${bar.tbActs} ${card.tbActs}`}>
          <button
            type="button"
            className={card.locchip}
            title="How numbers and money are written"
            onClick={() => openSettings("display")}
          >
            <Icon name="globe" />
            <b>{locale}</b>
            <span>
              {number(1240)} · {money(5740)}
            </span>
          </button>
          <SearchButton label="Commands" icon="spark" />
          <BarButton
            icon="settings"
            label="Settings"
            shortcut="S"
            onClick={() => openSettings("display")}
          />
          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary}`}
            aria-keyshortcuts="Control+S Meta+S"
            disabled={!dirty || isSaving || Boolean(preview)}
            onClick={() => void save()}
          >
            {isSaving ? (
              <span className={card.spinner} aria-hidden="true" />
            ) : (
              <Icon name="check" />
            )}
            <span>
              {isSaving ? "Saving…" : dirty ? "Save targets" : "Saved"}
            </span>
            <kbd className={ui.kbd} aria-hidden="true">
              Ctrl S
            </kbd>
          </button>
        </div>
      </TopBar>

      <div className={`${page.content} ${card.content}`}>
        <Designer
          phase={phase}
          draft={draft}
          saved={saved}
          mode={mode}
          preview={preview}
          isDirty={dirty}
          isSaving={isSaving}
          from={edit?.from ?? null}
          weight={weightOf(weight)}
          problems={problems}
          onRetry={loaded.reload}
          onMode={onMode}
          onType={onType}
          onLeave={(key) => edit && setLeft(new Set([...left, key]))}
          onSave={() => void save()}
          onBalance={balance}
          onUseMacros={useMacros}
          onDiscard={discard}
          onPreview={() => previewPreset(PRESETS[0])}
          onRestore={restoreLast}
          onApply={apply}
          onLeavePreview={() => setPreview(null)}
        />
        <div className={card.row2}>
          <Presets
            draft={draft.values}
            saved={saved}
            preview={preview}
            isReady={isReady}
            onPreview={setPreview}
          />
          <ProteinPerKg
            weight={weight}
            onWeight={setWeight}
            values={shown}
            saved={saved}
            onProtein={
              isReady && !preview
                ? (protein, perKg) => {
                    fill({ ...draft.values, protein });
                    say(
                      `Protein set to **${number(protein)} g** (${perKg} g/kg)`,
                      "weight",
                      undoTo(edit),
                    );
                  }
                : null
            }
          />
        </div>
        <Impact
          days={week.data?.days ?? null}
          failed={week.failed}
          onRetry={week.reload}
          weekNumber={weekNumberOf(isoWeek)}
          today={today}
          values={shown}
          preview={preview?.name}
          saved={saved}
        />
        <div className={card.row3}>
          <History
            versions={versions}
            failed={history.failed}
            onRetry={history.reload}
            onRestore={restore}
            menuOf={menuOf}
          />
          <div className={card.stack}>
            <SettingsCard
              sources={sources.data}
              onOpen={() => openSettings("display")}
              onSources={() => openSettings("sources")}
            />
            <TodayCard
              today={today}
              saved={saved}
              eaten={now?.eaten ?? null}
              planned={now?.planned ?? null}
              onSet={goToFields}
              onClear={clear}
              onRestore={restoreLast}
            />
          </div>
        </div>
        <About
          facts={about.data}
          failed={about.failed}
          today={today}
          onDiagnostics={copyDiagnostics}
          onHowToRestore={() =>
            say(
              "Make a backup: **npm run db:backup**. The restore steps are in **docs/process/release.md**",
              "database",
            )
          }
        />
      </div>

      {dirty && !preview && (
        <SaveBar
          changes={changesOf(draft, saved)}
          isSaving={isSaving}
          problem={failure}
          onDiscard={discard}
          onSave={() => void save()}
        />
      )}
      {settingsAt && (
        <SettingsDialog
          start={settingsAt}
          kept={kept}
          examples={examples}
          onSave={saveSettings}
          onClose={(left) => {
            onSettings(null);
            if (left)
              say(
                `Settings not saved · ${plural(left.count, "change")} discarded`,
                "undo",
                undefined,
                {
                  label: "Bring back",
                  run: () => openSettings(left.at, left.draft),
                },
              );
          }}
        />
      )}
      {leaving && (
        <LeaveDialog
          to={
            NAV.find(({ href }) =>
              href === "/" ? leaving.to === href : leaving.to.startsWith(href),
            )?.label ?? "another page"
          }
          changes={changesOf(draft, saved)}
          problems={allProblems.map(([key]) => key)}
          onDiscard={leaving.go}
          onSave={() => {
            setLeaving(undefined);
            void save(leaving.go);
          }}
          onClose={() => setLeaving(undefined)}
        />
      )}
      {toCopy && (
        <CopyDialog
          title={toCopy.title}
          label="Text to copy"
          text={toCopy.text}
          onClose={() => setToCopy(undefined)}
        />
      )}
      <Toasts toasts={toasts} above={dirty && !preview} onClose={closeToast} />
    </main>
  );
}
