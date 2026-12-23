import { isoWeekOf, type Targets } from "@nutrigo/shared";
import { type CSSProperties, useState } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useLocale, useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { shortDate, weekNumberOf } from "../shared/dates.ts";
import type { MenuItem } from "../shared/MenuButton.tsx";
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
  Diagnostics,
  SavedTargets,
  saveTargets,
  Sources,
  type Version,
  Versions,
  Week,
} from "./api.ts";
import card from "./Card.module.css";
import { About, SettingsCard, TodayCard } from "./Cards.tsx";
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
import { dayOf, History } from "./History.tsx";
import { Impact } from "./Impact.tsx";
import { Presets } from "./Presets.tsx";
import { ProteinPerKg, weightOf } from "./ProteinPerKg.tsx";
import { SaveBar } from "./SaveBar.tsx";

type Props = {
  onTargetsChange: (targets: Targets | null) => void;
  /** Opens the number and money format dialog. */
  onSettings: () => void;
};
/** `from`: "the Lean cut preset". */
type Edit = Draft & { from: string | null };

const restoredFrom = (version?: Version) =>
  version && `Restored from ${shortDate(dayOf(version.savedAt))}`;

/** The daily targets, and the settings of the app. */
export function TargetsPage({ onTargetsChange, onSettings }: Props) {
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

  // What is missing comes in step 4 of docs/pages/settings.md.
  const later = () => say("Not ready yet: it comes in step 4", "tool");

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
    } catch {
      setFailure("Your draft is kept: try again.");
      say("Couldn’t save the targets", "alert");
    } finally {
      setSaving(false);
    }
  }
  function save() {
    if (allProblems.length) {
      setRefused(true);
      document.getElementById(`target-${allProblems[0]![0]}`)?.focus();
      return;
    }
    const next = targetsOf(draft.values);
    void store(
      () =>
        saveTargets(
          next,
          edit?.from ? `From ${edit.from}` : "Edited on this page",
        ),
      `Targets saved · **${number(next.kcal)} kcal** · Today is up to date`,
      "check",
    );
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
      { label: "Copy as text", icon: "copy", disabled: isCleared, run: later },
      {
        label: isCurrent ? "Delete (it’s the current one)" : "Delete",
        icon: "trash",
        danger: true,
        disabled: isCurrent,
        run: later,
      },
    ];
  };

  const lastVersion = versions?.find(({ targets }) => targets);
  const now = week.data?.days.find(({ date }) => date === today);
  const goToFields = () => document.getElementById("target-kcal")?.focus();
  const restoreLast = lastVersion ? () => restore(lastVersion) : null;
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
            onClick={onSettings}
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
            onClick={onSettings}
          />
          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary}`}
            aria-keyshortcuts="Control+S Meta+S"
            disabled={!dirty || isSaving || Boolean(preview)}
            onClick={save}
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
          onBalance={balance}
          onUseMacros={useMacros}
          onDiscard={discard}
          onPreview={() =>
            setPreview({ ...PRESETS[0], from: "the Maintain preset" })
          }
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
              onOpen={onSettings}
              onSources={later}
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
          onDiagnostics={later}
          onHowToRestore={later}
        />
      </div>

      {dirty && !preview && (
        <SaveBar
          changes={changesOf(draft, saved)}
          isSaving={isSaving}
          problem={failure}
          onDiscard={discard}
          onSave={save}
        />
      )}
      <Toasts toasts={toasts} above={dirty && !preview} onClose={closeToast} />
    </main>
  );
}
