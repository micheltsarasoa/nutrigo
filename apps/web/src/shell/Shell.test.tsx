import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { axeViolations } from "../axe.ts";
import { Shell } from "./Shell.tsx";

const targets = { kcal: 2200, carbs: 240, protein: 160, fat: 75 };

beforeEach(() => {
  // jsdom has neither of these.
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  // jsdom has no layout: every button counts as visible.
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
    {},
  ] as unknown as DOMRectList);
});

const show = (props: Partial<Parameters<typeof Shell>[0]> = {}) =>
  render(
    <Shell current="/" targets={targets} onSettings={vi.fn()} {...props}>
      {props.children ?? <main>Page</main>}
    </Shell>,
  );

it("marks the current page and lists its shortcuts", () => {
  show({ current: "/groceries" });
  const nav = screen.getByRole("navigation", { name: "Main" });
  expect(within(nav).getAllByRole("link")).toHaveLength(6);
  expect(
    screen.getByRole("link", { current: "page" }).getAttribute("href"),
  ).toBe("/groceries");
  expect(screen.getByText("Store mode")).toBeTruthy();
  expect(screen.queryByText("Add food")).toBeNull();
});

it("shows the daily targets, offers to set them, or waits for them", () => {
  const { rerender } = show();
  const card = screen.getByRole("region", { name: "Saved daily targets" });
  expect(card.textContent).toContain("2200kcal");
  expect(within(card).getAllByRole("listitem")).toHaveLength(3);
  const at = (value: typeof targets | null | undefined) =>
    rerender(
      <Shell targets={value} onSettings={vi.fn()}>
        <main />
      </Shell>,
    );
  at(null);
  expect(screen.getByRole("link", { name: "Set" })).toBeTruthy();
  at(undefined);
  expect(
    screen.queryByRole("region", { name: "Saved daily targets" }),
  ).toBeNull();
});

it("switches the theme", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "Dark" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
});

it("on a narrow screen, the only visible theme button moves to the next theme", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  document.documentElement.dataset.theme = "dark";
  show();
  fireEvent.click(screen.getByRole("button", { name: "Dark" }));
  expect(document.documentElement.dataset.theme).toBe("auto");
});

it.each([
  { key: "k", ctrlKey: true },
  { key: "k", metaKey: true },
  { key: "/" },
])("opens the command palette with %o and filters it", (key) => {
  const onSettings = vi.fn();
  show({ onSettings });
  fireEvent.keyDown(document.body, key);
  const dialog = screen.getByRole("dialog", { name: "Search and commands" });
  fireEvent.change(within(dialog).getByRole("combobox"), {
    target: { value: "number" },
  });
  fireEvent.click(
    within(dialog).getByRole("option", { name: /Number and money format/ }),
  );
  expect(onSettings).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("a key clicks the page button that declares it, but not while typing", () => {
  const onClick = vi.fn();
  show({
    children: (
      <main>
        <button aria-keyshortcuts="N" onClick={onClick}>
          Add food
        </button>
        <input aria-label="Name" />
      </main>
    ),
  });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "n" });
  expect(onClick).not.toHaveBeenCalled();
  fireEvent.keyDown(document.body, { key: "n" });
  expect(onClick).toHaveBeenCalledOnce();
});

it("a key goes to the field that declares it", () => {
  show({
    children: (
      <main>
        <input aria-label="Calories" aria-keyshortcuts="T" />
      </main>
    ),
  });
  fireEvent.keyDown(document.body, { key: "t" });
  expect(document.activeElement).toBe(screen.getByRole("textbox"));
});

it("has no axe violations", async () => {
  const { container } = show();
  expect(await axeViolations(container)).toEqual([]);
});
