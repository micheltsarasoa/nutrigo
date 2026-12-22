// Prototype next to app: one image per page and width in compare/ (git-ignored), and the
// measured differences in the terminal. Classes match by name: `.meal__head` is `.mealHead`.
// Differences we keep are in compare-accepted.json, by page, with the reason.
// `npm run compare` for all pages, `npm run compare -- today plan` for some.
/* global URL, document, getComputedStyle, Node */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const PORT = "4180";
const PAGES = {
  today: "/",
  plan: "/plan/2026-W43",
  groceries: "/groceries/2026-W43",
  recipes: "/recipes",
  ingredients: "/ingredients",
  settings: "/targets",
};
const ACCEPTED = JSON.parse(
  readFileSync(new URL("compare-accepted.json", import.meta.url), "utf8"),
);
const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(PAGES);
const unknown = names.filter((name) => !(name in PAGES));
if (unknown.length) throw new Error(`Unknown page: ${unknown.join(", ")}`);

const server = spawn("node", ["apps/api/scripts/demo.ts"], {
  env: { ...process.env, PORT },
  stdio: ["ignore", "pipe", "inherit"],
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, // unset: Playwright's own browser
});

try {
  await new Promise((ready, reject) => {
    server.stdout.once("data", ready);
    server.once("exit", () => reject(new Error("The demo server stopped")));
  });
  mkdirSync("compare", { recursive: true });
  await Promise.all(
    names.flatMap((name) => [1280, 1440].map((width) => compare(name, width))),
  );
} finally {
  await browser.close();
  server.kill();
}

async function compare(name, width) {
  const [left, right] = await Promise.all([
    shoot(pathToFileURL(`design/proposals/${name}.html`).href, width),
    shoot(`http://localhost:${PORT}${PAGES[name]}`, width),
  ]);
  const page = await browser.newPage({
    viewport: { width: width * 2 + 16, height: 1100 },
  });
  await page.setContent(
    `<body style="margin:0;display:flex;gap:16px;background:red">
      <img src="${left.image}"><img src="${right.image}">`,
  );
  const file = `compare/${name}-${width}.png`;
  writeFileSync(file, await page.screenshot());
  console.log([file, ...differences(name, left, right)].join("\n"));
}

function differences(name, { styles: wanted }, { styles: got }) {
  const lines = [];
  const missing = [];
  const isAccepted = (cls, key) =>
    ACCEPTED[name]?.some(
      ({ classes, properties }) =>
        classes.includes(cls) && properties.includes(key),
    );
  let accepted = 0;
  for (const [cls, style] of Object.entries(wanted)) {
    if (!got[cls]) {
      if (isAccepted(cls, "missing")) accepted++;
      else missing.push(cls);
      continue;
    }
    const changed = Object.keys(style).filter(
      (key) =>
        key in got[cls] &&
        (typeof style[key] === "number"
          ? Math.abs(style[key] - got[cls][key]) > 1
          : style[key] !== got[cls][key]),
    );
    const open = changed.filter((key) => !isAccepted(cls, key));
    accepted += changed.length - open.length;
    if (open.length)
      lines.push(
        `  .${cls}: ${open.map((key) => `${key} ${style[key]} → ${got[cls][key]}`).join(", ")}`,
      );
  }
  if (missing.length) lines.push(`  Not in the app: ${missing.join(" ")}`);
  return [
    `  ${lines.length} open, ${accepted} accepted (prototype → app)`,
    ...lines,
  ];
}

async function shoot(url, width) {
  const page = await browser.newPage({
    viewport: { width, height: 1100 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await page.clock.setFixedTime(new Date("2026-10-23T16:10:00"));
  await page.goto(url, { waitUntil: "networkidle" });
  const image = await page.screenshot();
  const styles = await page.evaluate(measure);
  await page.close();
  return {
    image: `data:image/png;base64,${image.toString("base64")}`,
    styles,
  };
}

/** Runs in the page: the look of the first visible element of each class. */
function measure() {
  const found = {};
  for (const element of document.querySelectorAll("body *")) {
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const css = getComputedStyle(element);
    const look = {
      width: Math.round(box.width),
      height: Math.round(box.height),
      padding: css.padding,
      gap: css.gap,
      background: css.backgroundColor,
      border: css.borderWidth,
      radius: css.borderRadius,
      shadow: css.boxShadow,
      opacity: css.opacity,
    };
    const hasText = [...element.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.data.trim(),
    );
    if (hasText)
      Object.assign(look, {
        color: css.color,
        font: `${css.fontWeight} ${css.fontSize}/${css.lineHeight}`,
        spacing: css.letterSpacing,
      });
    if (element.matches("svg")) {
      look.stroke = css.strokeWidth;
      for (const cls of classes(element.parentElement))
        found[`${cls} svg`] ??= look;
    } else for (const cls of classes(element)) found[cls] ??= look;
  }
  return found;

  // CSS modules: `_mealHead_1a2b3_45`. Prototype: `meal__head`.
  function classes({ classList }) {
    return [...classList].map((name) =>
      (/^_(.+)_[\w-]+_\d+$/.exec(name)?.[1] ?? name).replace(
        /[-_]+(\w)/g,
        (_, letter) => letter.toUpperCase(),
      ),
    );
  }
}
