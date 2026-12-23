import { afterEach, describe, expect, it, vi } from "vitest";
import { guardLeaving, interceptLinks, navigate, subscribe } from "./router.ts";

function link(href: string, attrs: Record<string, string> = {}) {
  const a = document.createElement("a");
  a.href = href;
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  a.append(document.createElement("span"));
  document.body.append(a);
  return a;
}

// Returns whether the router took the click; then cancels it so jsdom doesn't try to navigate.
function click(target: Element, init: MouseEventInit = {}) {
  let taken = false;
  const last = (e: Event) => {
    taken = e.defaultPrevented;
    e.preventDefault();
  };
  addEventListener("click", last, { once: true });
  target.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, ...init }),
  );
  return taken;
}

describe("router", () => {
  const stop = interceptLinks();
  // jsdom has no scrolling.
  vi.stubGlobal("scrollTo", vi.fn());

  afterEach(() => {
    document.body.replaceChildren();
    history.replaceState(null, "", "/");
  });

  it("asks before leaving a guarded page, by a link or by Back", async () => {
    history.replaceState(null, "", "/plan");
    history.pushState(null, "", "/targets");
    const listener = vi.fn(() => location.pathname);
    const unsubscribe = subscribe(listener);
    const ask = vi.fn<(to: string, go: () => void) => void>();
    const stopGuard = guardLeaving(ask);

    navigate("/recipes");
    expect(location.pathname).toBe("/targets");
    expect(ask.mock.lastCall![0]).toBe("/recipes");
    navigate("/targets?x", true);
    expect(ask).toHaveBeenCalledTimes(1);

    history.back();
    await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
    expect(ask.mock.lastCall![0]).toBe("/plan");
    expect(location.pathname).toBe("/targets");

    ask.mock.lastCall![1]();
    expect(location.pathname).toBe("/plan");
    expect(listener).toHaveLastReturnedWith("/plan");
    stopGuard();
    navigate("/recipes");
    expect(location.pathname).toBe("/recipes");
    unsubscribe();
  });

  it("navigate() pushes the path and notifies subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    navigate("/recipes");
    expect(location.pathname).toBe("/recipes");
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it("navigate(to, true) replaces the entry instead of adding one", () => {
    const length = history.length;
    navigate("/plan", true);
    expect(location.pathname).toBe("/plan");
    expect(history.length).toBe(length);
  });

  it("notifies subscribers on back and forward", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    dispatchEvent(new PopStateEvent("popstate"));
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it("turns a click on an in-app link (or anything inside it) into navigate()", () => {
    expect(click(link("/plan/2026-W40").firstElementChild!)).toBe(true);
    expect(location.pathname).toBe("/plan/2026-W40");
  });

  it.each([
    ["a new-tab click", "/recipes", {}, { ctrlKey: true }],
    ["a middle click", "/recipes", {}, { button: 1 }],
    ["target=_blank", "/recipes", { target: "_blank" }, {}],
    ["a download", "/recipes", { download: "" }, {}],
    ["another origin", "https://example.org/recipes", {}, {}],
    ["an in-page #anchor", "#plan", {}, {}],
  ])("leaves %s to the browser", (_, href, attrs, init) => {
    expect(click(link(href, attrs), init)).toBe(false);
    expect(location.pathname).toBe("/");
  });

  it("stops intercepting when asked", () => {
    stop();
    expect(click(link("/recipes"))).toBe(false);
  });
});
