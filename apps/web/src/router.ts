import { useSyncExternalStore } from "react";

// ADR-0012: the History API and one click listener instead of a router.
// navigate() fires popstate itself, so one event covers links, Back and Forward.

type Ask = (to: string, go: () => void) => void;
/** The page that must not be left without asking. */
let guard: { page: string; ask: (to: string) => void } | null = null;

/** Another page is asked for: `ask` decides, and `go` leaves. */
export function guardLeaving(ask: Ask) {
  guard = {
    page: location.pathname,
    ask: (to) =>
      ask(to, () => {
        guard = null;
        navigate(to);
      }),
  };
  return () => {
    guard = null;
  };
}

/** `keepScroll`: what opens stands over the page. */
export function navigate(to: string, replace = false, keepScroll = false) {
  if (guard && new URL(to, location.href).pathname !== guard.page)
    return guard.ask(to);
  if (replace) history.replaceState(null, "", to);
  else history.pushState(null, "", to);
  if (!keepScroll) scrollTo(0, 0);
  dispatchEvent(new PopStateEvent("popstate"));
}

export function subscribe(listener: () => void) {
  const onPop = () => {
    if (guard && location.pathname !== guard.page) {
      // Back or Forward: the address has changed already, so it is put back.
      const to = location.pathname + location.search + location.hash;
      history.pushState(null, "", guard.page);
      guard.ask(to);
    } else listener();
  };
  addEventListener("popstate", onPop);
  return () => removeEventListener("popstate", onPop);
}

export const usePath = () =>
  useSyncExternalStore(subscribe, () => location.pathname);

// Plain <a href> clicks inside the app become navigate(). New-tab clicks, other
// origins, downloads and in-page #anchors stay with the browser.
function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest("a");
  if (!a || a.target || a.hasAttribute("download")) return;
  if (a.origin !== location.origin) return;
  if (a.pathname === location.pathname && a.hash) return;
  e.preventDefault();
  navigate(a.pathname + a.search + a.hash);
}

export function interceptLinks() {
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
