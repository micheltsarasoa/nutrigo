// Prototype next to app, one image per page and width, in compare/ (git-ignored).
// `npm run compare` for all pages, `npm run compare -- today plan` for some.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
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
      <img src="${left}"><img src="${right}">`,
  );
  writeFileSync(`compare/${name}-${width}.png`, await page.screenshot());
  console.log(`compare/${name}-${width}.png`);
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
  await page.close();
  return `data:image/png;base64,${image.toString("base64")}`;
}
