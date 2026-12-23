import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axeViolations } from "../../axe.ts";
import { navigate } from "../../router.ts";
import {
  type PageCommands,
  PaletteContext,
} from "../../shell/palette-commands.ts";
import type { Section } from "./SettingsDialog.tsx";
import { TargetsPage } from "./TargetsPage.tsx";

// jsdom has no modal dialogs and no popovers.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
HTMLElement.prototype.hidePopover = () => {};

const SAVED = { kcal: 2200, carbs: 240, protein: 160, fat: 75 };
const OLD = { kcal: 2000, carbs: 220, protein: 120, fat: 70 };
const CLEARED = [
  {
    id: 2,
    savedAt: "2026-10-22T08:14:00.000Z",
    note: "Targets cleared",
    targets: null,
  },
  { id: 1, savedAt: "2026-08-10T12:02:00.000Z", note: null, targets: OLD },
];
const day = (date: string, kcal: number, isPast: boolean) => {
  const food = { kcal, carbs: 200, protein: 100, fat: 70 };
  return { date, isPast, eaten: food, planned: food };
};

const ABOUT = {
  version: "1.2.3",
  builtAt: "2026-10-21T10:00:00.000Z",
  database: { file: "data/nutrigo.db", bytes: 1_900_000 },
  backups: [
    { date: "2026-10-23", savedAt: "2026-10-23T10:00:00", bytes: 1_900_000 },
    { date: "2026-10-20", savedAt: "2026-10-20T10:00:00", bytes: 1_800_000 },
  ],
};

let saved: typeof SAVED | null;
let about: typeof ABOUT;
/** URLs that fail. */
let broken: string[];
let requests: { method: string; url: string; body: unknown }[];
beforeEach(() => {
  history.replaceState(null, "", "/targets");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.useFakeTimers({ now: new Date("2026-10-23T16:10:00"), toFake: ["Date"] });
  localStorage.clear();
  saved = SAVED;
  about = ABOUT;
  broken = [];
  requests = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (broken.includes(`${method} ${url}`))
        return new Response("{}", { status: 500 });
      if (method !== "GET") {
        const body = init?.body ? JSON.parse(init.body as string) : undefined;
        requests.push({ method, url, body });
        if (url !== "/api/targets") return Response.json(null);
        const { kcal, carbs, protein, fat } = body ?? {};
        saved = method === "DELETE" ? null : { kcal, carbs, protein, fat };
        return Response.json(saved);
      }
      if (url === "/api/targets") return Response.json(saved);
      if (url === "/api/targets/history")
        return Response.json(
          saved
            ? [
                {
                  id: 2,
                  savedAt: "2026-10-20T08:14:00.000Z",
                  note: "From the Lean cut preset",
                  targets: SAVED,
                },
                {
                  id: 1,
                  savedAt: "2026-08-10T12:02:00.000Z",
                  note: null,
                  targets: OLD,
                },
              ]
            : CLEARED,
        );
      if (url === "/api/settings/diagnostics") return Response.json(about);
      if (url === "/api/nutrition/week/2026-W43")
        return Response.json({
          days: [1800, 2200, 2200, 2200, 2200, 2300, 2600].map((kcal, i) =>
            day(`2026-10-${19 + i}`, kcal, i < 4),
          ),
        });
      if (url === "/api/settings") return Response.json({ locale: "fr-FR" });
      return Response.json({ ciqual: true, off: true });
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const onTargetsChange = vi.fn();
const onLocale = vi.fn();
let commands: PageCommands | null;
const palette = {
  open: () => {},
  query: "",
  setPageCommands: (next: PageCommands | null) => void (commands = next),
};
function Page() {
  const [settingsAt, setSettingsAt] = useState<Section | null>(null);
  return (
    <PaletteContext value={palette}>
      <TargetsPage
        onTargetsChange={onTargetsChange}
        onLocale={onLocale}
        settingsAt={settingsAt}
        onSettings={setSettingsAt}
      />
    </PaletteContext>
  );
}
async function open() {
  const view = render(<Page />);
  await screen.findByRole("textbox", { name: "Calories" });
  return view;
}
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const type = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const saveBar = () => screen.queryByRole("region", { name: "Unsaved targets" });

it("shows the saved targets, the week and the history", async () => {
  const { container } = await open();
  expect(field("Calories").value).toBe("2200");
  expect(field("Fat").value).toBe("75");
  expect(saveBar()).toBeNull();
  expect(
    await screen.findByRole("img", {
      name: "Monday: 1800 kcal eaten, under the draft target",
    }),
  ).toBeTruthy();
  expect(await screen.findByText(/2 versions since Mon 10 Aug/)).toBeTruthy();
  expect(await axeViolations(container)).toEqual([]);
});

it("saves the draft, then can undo it", async () => {
  await open();
  type("Calories", "2100");
  expect(within(saveBar()!).getByText("kcal 2200 → 2100 kcal")).toBeTruthy();
  fireEvent.click(
    within(saveBar()!).getByRole("button", { name: /Save targets/ }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests).toEqual([
    {
      method: "PUT",
      url: "/api/targets",
      body: { ...SAVED, kcal: 2100, note: "Edited on this page" },
    },
    {
      method: "PUT",
      url: "/api/targets",
      body: { ...SAVED, note: "Restored from Tue 20 Oct" },
    },
  ]);
  expect(onTargetsChange).toHaveBeenLastCalledWith(SAVED);
});

it("asks to fix a field before saving", async () => {
  await open();
  type("Protein", "");
  fireEvent.click(
    within(saveBar()!).getByRole("button", { name: /Save targets/ }),
  );
  expect(screen.getByText("Enter a value. 0 is fine.")).toBeTruthy();
  expect(document.activeElement).toBe(field("Protein"));
  expect(requests).toEqual([]);
});

it("keeps the draft when the save fails", async () => {
  broken = ["PUT /api/targets"];
  await open();
  type("Calories", "2100");
  fireEvent.click(
    within(saveBar()!).getByRole("button", { name: /Save targets/ }),
  );
  expect(await screen.findByText("Couldn’t save")).toBeTruthy();
  expect(field("Calories").value).toBe("2100");
});

it("previews a preset, then puts it in the draft", async () => {
  await open();
  click(/^Lean cut/);
  expect(field("Calories").value).toBe("1850");
  expect(field("Calories").readOnly).toBe(true);
  expect(saveBar()).toBeNull();
  click(/^Back to my draft/);
  expect(field("Calories").value).toBe("2200");
  click(/^Lean cut/);
  click("Apply to the draft");
  expect(field("Protein").value).toBe("170");
  expect(saveBar()).toBeTruthy();
  click("Back to saved");
  expect(field("Protein").value).toBe("160");
});

it("writes the macros in % of the kcal", async () => {
  await open();
  click("% of kcal");
  expect(field("Protein").value).toBe("29,1");
  expect(saveBar()).toBeNull();
});

it("balances the macros", async () => {
  await open();
  type("Calories", "1900");
  click(/^Balance macros/);
  expect(field("Protein").value).toBe("160");
  expect(screen.getByText(/balanced\.$/)).toBeTruthy();
});

it("sets the protein from the body weight", async () => {
  await open();
  type("Body weight", "72");
  click(/^2 g\/kg/);
  expect(field("Protein").value).toBe("144");
});

it("restores an older version", async () => {
  await open();
  fireEvent.click(
    await screen.findByRole("button", { name: /^Restore 2000 kcal/ }),
  );
  await waitFor(() => expect(field("Calories").value).toBe("2000"));
  expect(requests[0]!.body).toEqual({
    ...OLD,
    note: "Restored from Mon 10 Aug",
  });
});

it("notes the preset the targets come from", async () => {
  await open();
  click(/^Lean cut/);
  click("Apply to the draft");
  fireEvent.click(
    within(saveBar()!).getByRole("button", { name: /Save targets/ }),
  );
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]!.body).toMatchObject({ note: "From the Lean cut preset" });
});

it("clears the targets, then can undo it", async () => {
  await open();
  await screen.findByText("From the Lean cut preset");
  click("Clear targets");
  expect(await screen.findByText("Current: none")).toBeTruthy();
  expect(screen.getByText("Targets cleared")).toBeTruthy();
  expect(onTargetsChange).toHaveBeenLastCalledWith(null);
  expect(field("Calories").value).toBe("");
  click("Undo");
  await waitFor(() => expect(field("Calories").value).toBe("2200"));
  expect(requests.map(({ method }) => method)).toEqual(["DELETE", "PUT"]);
});

it("restores the last targets after they were cleared", async () => {
  saved = null;
  await open();
  await screen.findByText("Current: none");
  click("Restore the last targets");
  await waitFor(() => expect(field("Calories").value).toBe("2000"));
});

it("shows the version, the database and its backups", async () => {
  await open();
  const about = within(screen.getByRole("region", { name: "About this app" }));
  expect(await about.findByText("1.2.3 · built Wed 21 Oct")).toBeTruthy();
  expect(about.getByText("2 backups · 3,7 MB")).toBeTruthy();
  expect(about.getByText("2026-10-23.db").parentElement!.textContent).toBe(
    "Today, 10:00 · 2026-10-23.db",
  );
});

it("says when there is no backup", async () => {
  about = { ...ABOUT, backups: [] };
  await open();
  expect(await screen.findByText("None yet")).toBeTruthy();
});

it("starts empty, with a preset to begin", async () => {
  saved = null;
  await open();
  expect(field("Calories").value).toBe("");
  click(/^Preview “Maintain”/);
  expect(field("Calories").value).toBe("2200");
});

it("says when the targets don't load, and tries again", async () => {
  broken = ["GET /api/targets"];
  render(<Page />);
  expect(await screen.findByText("Couldn’t load your targets")).toBeTruthy();
  expect(screen.getByText("Not loaded")).toBeTruthy();
  broken = [];
  click("Try again");
  expect(await screen.findByRole("textbox", { name: "Calories" })).toBeTruthy();
});

const key = (name: string, press: string, shiftKey = false) =>
  fireEvent.keyDown(field(name), { key: press, shiftKey });
const settingsWindow = () =>
  within(screen.getByRole("dialog", { name: "Settings" }));

it("moves a field with the arrows, and Enter goes to the next one, then saves", async () => {
  await open();
  key("Calories", "ArrowUp");
  key("Calories", "ArrowDown", true);
  expect(field("Calories").value).toBe("2100");
  key("Calories", "Enter");
  expect(document.activeElement).toBe(field("Carbs"));
  expect(requests).toEqual([]);
  key("Fat", "Enter");
  await waitFor(() => expect(requests).toHaveLength(1));
});

it("shows the macros of a day while it has the focus", async () => {
  await open();
  const day = await screen.findByRole("img", { name: /^Sunday: 2600 kcal/ });
  fireEvent.focus(day);
  const tip = screen.getByRole("tooltip", { hidden: true });
  expect(tip.textContent).toContain("▲ Over");
  expect(tip.textContent).toContain("200 / 240 g");
  fireEvent.blur(day);
  expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
});

it("deletes an old version, then puts it back", async () => {
  await open();
  fireEvent.click(
    await screen.findByRole("button", { name: "More for Mon 10 Aug" }),
  );
  fireEvent.click(
    screen.getAllByRole("menuitem", { name: "Delete", hidden: true })[0]!,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await screen.findByText("Undone");
  expect(requests).toEqual([
    { method: "DELETE", url: "/api/targets/history/1", body: undefined },
    {
      method: "PUT",
      url: "/api/targets/history/1",
      body: { savedAt: "2026-08-10T12:02:00.000Z", note: null, targets: OLD },
    },
  ]);
});

it("shows the diagnostics to copy by hand when the browser refuses", async () => {
  await open();
  click("Copy diagnostics");
  const text = (await screen.findByRole<HTMLTextAreaElement>("textbox", {
    name: "Text to copy",
  }))!.value;
  expect(text).toContain("Targets: 2200 kcal · carbs 240 g");
  expect(text).toContain("CIQUAL + Open Food Facts");
});

it("saves the format and the sources together, then can undo it", async () => {
  await open();
  click("Settings");
  const dialog = settingsWindow();
  fireEvent.click(await dialog.findByRole("radio", { name: /Ireland/ }));
  fireEvent.click(dialog.getByRole("tab", { name: /Nutrition sources/ }));
  fireEvent.click(dialog.getByRole("switch", { name: "Search CIQUAL" }));
  expect(dialog.getByText("2 unsaved changes")).toBeTruthy();
  expect(dialog.getByText("1 tab")).toBeTruthy();
  expect(await axeViolations(document.body)).toEqual([]);
  fireEvent.click(dialog.getByRole("button", { name: "Save settings" }));
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  await waitFor(() => expect(requests).toHaveLength(4));
  const sources = "/api/settings/nutrition-sources";
  expect(requests.map(({ url, body }) => [url, body])).toEqual([
    [sources, { ciqual: false, off: true }],
    ["/api/settings", { locale: "en-IE" }],
    [sources, { ciqual: true, off: true }],
    ["/api/settings", { locale: "fr-FR" }],
  ]);
  expect(onLocale).toHaveBeenCalledWith("en-IE");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("keeps the settings after a failed save, and brings them back after Cancel", async () => {
  broken = ["PUT /api/settings"];
  await open();
  click("Settings");
  fireEvent.click(
    await settingsWindow().findByRole("radio", { name: /Ireland/ }),
  );
  fireEvent.click(
    settingsWindow().getByRole("button", { name: "Save settings" }),
  );
  await settingsWindow().findByRole("button", { name: "Retry save" });
  fireEvent.click(settingsWindow().getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  click("Bring back");
  expect(
    (
      await settingsWindow().findByRole<HTMLInputElement>("radio", {
        name: /Ireland/,
      })
    ).checked,
  ).toBe(true);
});

it("says when the settings don't load, and tries again", async () => {
  await open();
  broken = ["GET /api/settings"];
  click("Settings");
  expect(
    await settingsWindow().findByText("Couldn’t load the settings"),
  ).toBeTruthy();
  broken = [];
  fireEvent.click(settingsWindow().getByRole("button", { name: "Try again" }));
  expect(
    await settingsWindow().findByRole("radio", { name: /France/ }),
  ).toBeTruthy();
});

it("asks before leaving with a draft", async () => {
  await open();
  type("Calories", "2100");
  act(() => navigate("/groceries"));
  const question = () => within(screen.getByRole("dialog"));
  expect(question().getByText(/heading to Groceries/)).toBeTruthy();
  expect(question().getByRole("listitem").textContent).toBe(
    "Calories2200 kcal → 2100 kcal",
  );
  fireEvent.click(question().getByRole("button", { name: "Keep editing" }));
  expect(location.pathname).toBe("/targets");

  act(() => navigate("/groceries"));
  fireEvent.click(question().getByRole("button", { name: "Save and leave" }));
  await waitFor(() => expect(location.pathname).toBe("/groceries"));
  expect(requests[0]!.body).toMatchObject({ kcal: 2100 });
});

it("leaves without the draft", async () => {
  await open();
  type("Calories", "");
  act(() => navigate("/"));
  fireEvent.click(screen.getByRole("button", { name: "Discard and leave" }));
  expect(location.pathname).toBe("/");
  expect(requests).toEqual([]);
});

it("sets the calories from the command palette", async () => {
  await open();
  const [set] = commands!("2 350");
  expect(set!.label).toBe("Set calories to 2350 kcal");
  act(() => set!.run());
  expect(field("Calories").value).toBe("2350");
  const labels = commands!("").map(({ label }) => label);
  expect(labels.slice(0, 2)).toEqual(["Save the targets", "Discard the draft"]);
  expect(commands!("restore targets")).toHaveLength(1);
  act(() => commands!("turn ciqual")[0]!.run());
  await waitFor(() =>
    expect(requests[0]!.body).toEqual({ ciqual: false, off: true }),
  );
});
