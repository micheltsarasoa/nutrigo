import {
  formatEUR,
  formatNumber,
  type Locale,
  type Targets,
} from "@nutrigo/shared";
import { fold } from "../../shell/fold.ts";
import type { Command } from "../../shell/palette-commands.ts";
import { PaletteIcon } from "../../shell/PaletteIcon.tsx";
import ui from "../../shell/ui.module.css";
import { shortDate } from "../shared/dates.ts";
import { type Action, actionCommands } from "../shared/food-commands.tsx";
import { numberOf } from "../shared/number-of.ts";
import { type Preferences, sourcesText, type Version } from "./api.ts";
import {
  balanceOf,
  type Mode,
  PRESETS,
  problemOf,
  type Values,
} from "./draft.ts";
import { dayOf, timeOf } from "./History.tsx";
import { macrosText } from "./Presets.tsx";
import type { Section } from "./SettingsDialog.tsx";

type Context = {
  isReady: boolean;
  isDirty: boolean;
  values: Values;
  mode: Mode;
  saved: Targets | null;
  versions: Version[];
  /** Null while they load. */
  settings: Preferences | null;
  number: (n: number) => string;
  onKcal: (kcal: number) => void;
  onSave: () => void;
  onDiscard: () => void;
  onFields: () => void;
  onMode: (mode: Mode) => void;
  onBalance: () => void;
  onPreset: (preset: (typeof PRESETS)[number]) => void;
  onRestore: (version: Version) => void;
  onClear: () => void;
  onSettings: (section: Section) => void;
  /** Saves at once. */
  onChange: (next: Partial<Preferences>) => void;
  onDiagnostics: () => void;
};

/** What Targets & settings adds to the command palette. */
export function targetCommands(query: string, on: Context): Command[] {
  const text = query.trim();
  const kcal = Math.round(numberOf(text.replace(/\s/g, "")));
  const canSet =
    on.isReady && text && !problemOf("kcal", String(kcal), "g", on.number);
  const quick: Command[] = canSet
    ? [
        {
          id: "quick",
          group: "Quick",
          quick: true,
          mark: <PaletteIcon name="kcal" />,
          label: `Set calories to ${on.number(kcal)} kcal`,
          detail:
            on.mode === "pct"
              ? "Macros follow (% of kcal mode)"
              : "Macros stay in grams · the balance check updates",
          end: <kbd className={ui.kbd}>Enter</kbd>,
          run: () => on.onKcal(kcal),
        },
      ]
    : [];
  return [
    ...quick,
    ...actionCommands(actionsOf(on), fold(text)).slice(0, text ? 10 : 9),
  ];
}

function actionsOf(on: Context): Action[] {
  const { values, saved, versions, settings, number } = on;
  const { level, macroKcal } = balanceOf(values);
  const last = versions.find(({ targets }) => targets);
  const other: Locale = settings?.locale === "fr-FR" ? "en-IE" : "fr-FR";
  const onOff = (isOn: boolean) => (isOn ? "off" : "on");
  const targetActions: (Action | false | null | undefined)[] = [
    on.isDirty && {
      label: "Save the targets",
      detail: "Keep the draft",
      icon: "check",
      shortcut: "Ctrl S",
      run: on.onSave,
    },
    on.isDirty && {
      label: "Discard the draft",
      detail: "Back to the saved targets",
      icon: "undo",
      run: on.onDiscard,
    },
    {
      label: "Edit the targets",
      detail: "Go to the calories field",
      icon: "kcal",
      shortcut: "T",
      run: on.onFields,
    },
    {
      label:
        on.mode === "g" ? "Enter macros as % of kcal" : "Enter macros in grams",
      detail: "Switch the form",
      icon: "percent",
      shortcut: "M",
      run: () => on.onMode(on.mode === "g" ? "pct" : "g"),
    },
    (level === "note" || level === "warn") && {
      label: "Balance macros to kcal",
      detail: `Macros add up to ${number(Math.round(macroKcal))}, target ${number(Math.round(values.kcal))}`,
      icon: "balance",
      shortcut: "B",
      run: on.onBalance,
    },
    ...PRESETS.map((preset, i) => ({
      label: `Preview preset: ${preset.name}`,
      detail: `${number(preset.values.kcal)} kcal · ${macrosText(preset.values, number)}`,
      icon: preset.icon,
      shortcut: String(i + 1),
      run: () => on.onPreset(preset),
    })),
    ...versions.slice(1).map(
      (version) =>
        version.targets && {
          label: `Restore targets from ${shortDate(dayOf(version.savedAt))}, ${timeOf(version.savedAt)}`,
          detail: `${number(version.targets.kcal)} kcal${version.note ? ` · ${version.note}` : ""}`,
          icon: "history" as const,
          run: () => on.onRestore(version),
        },
    ),
    saved
      ? {
          label: "Clear targets",
          detail: "See Today without a ring",
          icon: "trash",
          run: on.onClear,
        }
      : last && {
          label: "Restore the last targets",
          detail: "Today gets its ring back",
          icon: "history",
          run: () => on.onRestore(last),
        },
  ];
  const settingActions: Action[] = settings
    ? [
        {
          label: "Settings: Display",
          detail: `Numbers and money · ${settings.locale}`,
          icon: "globe",
          shortcut: "S",
          run: () => on.onSettings("display"),
        },
        {
          label: "Settings: Nutrition sources",
          detail: sourcesText(settings),
          icon: "database",
          run: () => on.onSettings("sources"),
        },
        {
          label: `Write numbers as ${other}`,
          detail: `${formatNumber(1240, other)} kcal · ${formatEUR(5740, other)} · saves at once`,
          icon: "globe",
          run: () => on.onChange({ locale: other }),
        },
        {
          label: `Turn Open Food Facts ${onOff(settings.off)}`,
          detail: "Nutrition sources · saves at once",
          icon: "barcode",
          run: () => on.onChange({ off: !settings.off }),
        },
        {
          label: `Turn CIQUAL ${onOff(settings.ciqual)}`,
          detail: "Nutrition sources · saves at once",
          icon: "leaf",
          run: () => on.onChange({ ciqual: !settings.ciqual }),
        },
      ]
    : [];
  return [
    ...(on.isReady ? targetActions.filter((action) => !!action) : []),
    ...settingActions,
    {
      label: "Copy diagnostics",
      detail: "Version, settings, window · no personal data",
      icon: "copy",
      run: on.onDiagnostics,
    },
  ];
}
