import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, NotFound } from "./app.tsx";
import { axeViolations } from "./axe.ts";
import { usePath } from "./router.ts";

// jsdom has no modal dialogs and no popovers.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

const heading = () =>
  within(screen.getByRole("main")).getByRole("heading", { level: 1 });
const current = () =>
  within(screen.getByRole("navigation", { name: "Main" }))
    .getAllByRole("link")
    .filter((a) => a.getAttribute("aria-current") === "page")
    .map((a) => a.textContent);

describe("App", () => {
  it.each([
    ["/", "Today"],
    ["/recipes", "Recipes"],
    ["/groceries/2026-W40", "Groceries"],
    ["/targets", "Targets & settings", "Settings"],
  ])(
    "%s shows the %s page inside the shell, marked current",
    (path, name, nav = name) => {
      render(<App path={path} wide={false} />);
      expect(heading().textContent).toBe(name);
      expect(current()).toEqual([nav]);
    },
  );

  it.each(["/plan/2026-W40", "/plan/2026-W41"])(
    "%s shows the meal plan inside the shell, marked current",
    (path) => {
      vi.stubGlobal("fetch", () => new Promise(() => {}));
      render(<App path={path} wide={false} />);
      expect(heading().textContent).toMatch(/^Week 4[01] /);
      expect(current()).toEqual(["Meal plan"]);
      vi.unstubAllGlobals();
    },
  );

  it.each(["/nope", "/recipes/", "/plan/next-week", "/plan/2026-W40/x"])(
    "%s shows Page not found, still inside the shell",
    (path) => {
      render(<App path={path} wide={false} />);
      expect(heading().textContent).toBe("Page not found");
      expect(current()).toEqual([]);
    },
  );

  it.each([false, true])("has no axe violations (wide: %s)", async (wide) => {
    const { container } = render(
      <App path="/groceries/2026-W40" wide={wide} />,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("loads the playground on /playground in dev and preview builds, outside the shell", async () => {
    render(<App path="/playground" wide={false} />);
    // The lazy chunk loads every *.playground.tsx; under coverage that takes over findBy's default 1 s.
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Playground" },
        { timeout: 5000 },
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });
});

describe("App /ingredients (SPEC-002)", () => {
  it("renders the ingredients page, with the Ingredients tab current", () => {
    render(<App path="/ingredients" wide={false} />);
    expect(heading().textContent).toBe("Ingredients");
    expect(current()).toEqual(["Ingredients"]);
  });

  it("/ingredients/abc shows Page not found", () => {
    render(<App path="/ingredients/abc" wide={false} />);
    expect(heading().textContent).toBe("Page not found");
    expect(current()).toEqual([]);
  });
});

describe("App recipe routes (SPEC-002)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["/recipes", "Loading recipes…"],
    ["/recipes/new", "Loading recipes…"],
    ["/recipes/42/edit", "Loading recipes…"],
  ])(
    "%s renders its recipe page, with the Recipes tab current",
    (path, loading) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise(() => {})),
      );
      render(<App path={path} wide={false} />);
      expect(screen.getByText(loading)).toBeTruthy();
      expect(current()).toEqual(["Recipes"]);
    },
  );

  it.each(["/recipes/abc", "/recipes/new/edit", "/recipes/42/x"])(
    "%s shows Page not found",
    (path) => {
      render(<App path={path} wide={false} />);
      expect(heading().textContent).toBe("Page not found");
      expect(current()).toEqual([]);
    },
  );
});

describe("NotFound", () => {
  it("shows a page-not-found heading in the main landmark (production /playground, SPEC-001 AC-4)", () => {
    render(<NotFound />);
    expect(heading().textContent).toBe("Page not found");
  });
});

describe("App settings (SPEC-008)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    history.replaceState(null, "", "/");
  });

  it("loads the format once at start, and opens the window from any page", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.startsWith("/api/settings")
        ? Response.json(
            url.endsWith("sources")
              ? { ciqual: true, off: true }
              : { locale: "en-IE" },
          )
        : new Promise<Response>(() => {}),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("scrollTo", vi.fn());
    const Router = () => <App path={usePath()} wide />;
    render(<Router />);
    const loads = () =>
      fetchMock.mock.calls.filter(([url]) => url === "/api/settings");
    expect(loads()).toHaveLength(1);

    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    fireEvent.change(
      screen.getByRole("combobox", { name: /^Search foods, recipes/ }),
      { target: { value: "number and" } },
    );
    fireEvent.click(
      screen.getByRole("option", { name: /Number and money format/ }),
    );
    expect(location.pathname).toBe("/targets");
    const dialog = within(screen.getByRole("dialog", { name: "Settings" }));
    expect(
      (await dialog.findByRole<HTMLInputElement>("radio", { name: /Ireland/ }))
        .checked,
    ).toBe(true);
    expect(loads()).toHaveLength(2);
  });
});
