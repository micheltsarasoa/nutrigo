import { StrictMode, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { initializeTheme } from "./theme.ts";
import { interceptLinks, usePath } from "./router.ts";
import "./design-system/tokens.css";
import "./prototype.css";
import "./design-system/fonts.css";
import "./design-system/global.css";
import "./design-system/themes.css";

// --breakpoint-desktop: Groceries switches from cards to a table.
const desktop = matchMedia("(min-width: 1200px)");
const onResize = (listener: () => void) => {
  desktop.addEventListener("change", listener);
  return () => desktop.removeEventListener("change", listener);
};

function Root() {
  const path = usePath();
  const wide = useSyncExternalStore(onResize, () => desktop.matches);
  return <App path={path} wide={wide} />;
}

interceptLinks();
initializeTheme();

// index.html always has #root.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
