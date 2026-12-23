// Prototype next to app: one image per page, width and theme in compare/ (git-ignored), and the
// measured differences in the terminal. `today-add` is a page with something opened. Classes match by name: `.meal__head` is `.mealHead`.
// Differences we keep are in compare-accepted.json, by page, with the reason.
// `npm run compare` for all pages, `npm run compare -- today plan` for some.
/* global URL, document, getComputedStyle, Node */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

/** One server each, so a view that saves something can't change another image. */
const SIZES = [
  { width: 1280, theme: "light", port: 4180 },
  { width: 1440, theme: "light", port: 4181 },
  { width: 1440, theme: "dark", port: 4182 },
];
/** Views that save something: they run last, one by one. */
const SAVES = ["today-toast", "groceries-pay", "groceries-put", "fridge-toast"];
const PAGES = {
  today: "/",
  plan: "/plan/2026-W43",
  groceries: "/groceries/2026-W43",
  recipes: "/recipes",
  ingredients: "/ingredients",
  settings: "/targets",
  fridge: "/fridge/2026-W43",
};
const ACCEPTED = JSON.parse(
  readFileSync(new URL("compare-accepted.json", import.meta.url), "utf8"),
);
/** What to open before measuring, on both sides: `today-add` is Today with this dialog. */
const OPENED = {
  "today-add": async (page) => {
    // Clicks wait for the page to be ready; a key press would be lost.
    await page
      .getByRole("button", { name: /^Add food/ })
      .last()
      .click();
    await page
      .getByRole("option", { name: /Skyr nature/ })
      .first()
      .click();
  },
  "today-edit": (page) =>
    page
      .getByRole("button", { name: /^Pain complet, .*Edit$/ })
      .first()
      .click(),
  "today-palette": async (page) => {
    await page
      .getByRole("button", { name: "Search foods and recipes" })
      .click();
    await page.keyboard.type("skyr 150 breakfast");
  },
  "today-menu": async (page) => {
    const button = page.getByRole("button", {
      name: "More actions for Dinner",
    });
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300); // scrolling closes the prototype's menu
    await button.click();
    await page.getByRole("menuitem", { name: "Clear dinner" }).waitFor();
  },
  "today-toast": async (page) => {
    await page
      .getByRole("button", { name: /Mark (eaten: )?Riz basmati/ })
      .click();
    await page.getByRole("button", { name: "Undo" }).waitFor();
  },
  "plan-board": async (page) => {
    await page.getByRole("button", { name: "Close recipe drawer" }).click();
    await page.mouse.move(0, 0); // or the day under it lights up
    await page
      .getByRole("heading", { name: "Week board" })
      .evaluate((heading) => heading.scrollIntoView());
  },
  "plan-add": async (page) => {
    await page.getByRole("button", { name: /^Add meal/ }).click();
    await page
      .getByRole("option", { name: /Dahl de lentilles/ })
      .first()
      .click();
  },
  "plan-edit": (page) =>
    page
      .getByRole("button", { name: /^Salade niçoise, .*Edit$/ })
      .first()
      .click(),
  "plan-menu": async (page) => {
    const card = page.getByRole("button", {
      name: /^Actions for Bol skyr/,
    });
    await card.first().focus();
    await page.waitForTimeout(300);
    await page.keyboard.press("Enter");
    await page
      .getByRole("menuitem", { name: "Cook once, eat twice" })
      .waitFor();
  },
  "plan-copy": async (page) => {
    await page.getByRole("button", { name: "Copy week" }).click();
    await page.getByRole("menuitem", { name: /Copy last week/ }).click();
  },
  "plan-groceries": (page) =>
    page.getByRole("button", { name: "Build grocery list" }).click(),
  "plan-suggestions": async (page) => {
    await page.getByRole("button", { name: "Fill 3 gaps" }).click();
    await page.mouse.move(0, 0);
  },
  "plan-tip": async (page) => {
    await page.getByRole("button", { name: /23: add a meal/ }).focus();
  },
  "plan-palette": async (page) => {
    await page
      .getByRole("button", { name: "Search recipes and commands" })
      .click();
    await page.keyboard.type("dahl");
  },
  "groceries-list": (page) => scrollTo(page, "Shopping list"),
  "groceries-insights": (page) => scrollTo(page, "Spending insights"),
  "groceries-add": async (page) => {
    await page
      .getByRole("button", { name: /^Add item/ })
      .first()
      .click();
    await page.getByRole("textbox", { name: "Item" }).fill("lait");
  },
  "groceries-price": async (page) => {
    await openRowMenu(page, "Riz basmati cuit");
    await page.getByRole("menuitem", { name: /^Price per pack/ }).click();
  },
  "groceries-regen": async (page) => {
    await page.getByRole("button", { name: /^Regenerate/ }).click();
    await page.mouse.move(0, 0);
  },
  "groceries-menu": (page) => openRowMenu(page, "Riz basmati cuit"),
  "groceries-meals": async (page) => {
    await openRowMenu(page, "Riz basmati cuit");
    await page.getByRole("menuitem", { name: "Planned meals" }).click();
  },
  "groceries-select": async (page) => {
    await scrollTo(page, "Shopping list");
    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page
      .getByRole("checkbox", { name: /^Select/ })
      .nth(1)
      .click();
  },
  "groceries-store": async (page) => {
    await page.getByRole("button", { name: /^Store mode/ }).click();
    await page
      .getByRole("checkbox", { name: /^Riz basmati/ })
      .scrollIntoViewIfNeeded();
  },
  "groceries-palette": async (page) => {
    await page.getByRole("button", { name: /^Commands/ }).click();
    await page.keyboard.type("lait");
  },
  "groceries-pay": async (page) => {
    await page.getByRole("button", { name: /^Store mode/ }).click();
    await page.getByRole("checkbox", { name: /^Riz basmati/ }).click();
  },
  "groceries-choose": (page) =>
    page.getByRole("button", { name: "Choose per food" }).click(),
  "groceries-put": async (page) => {
    await page.getByRole("button", { name: /^Store mode/ }).click();
    const row = page.getByRole("checkbox", { name: /^Riz basmati/ });
    // In the app, the view before has ticked it.
    if (!(await row.isChecked())) {
      await row.click();
      await page.getByRole("button", { name: /^Skip/ }).click();
    }
    await page.getByRole("button", { name: /^Finish & add/ }).click();
  },
  "recipes-library": (page) => scrollToLibrary(page),
  "recipes-list": async (page) => {
    await page.getByRole("button", { name: "List", exact: true }).click();
    await scrollToLibrary(page);
  },
  "recipes-empty": async (page) => {
    await page.getByRole("searchbox").fill("pizza");
    await scrollToLibrary(page);
  },
  "recipes-select": async (page) => {
    await page.getByRole("button", { name: /^Select/ }).click();
    await scrollToLibrary(page);
    await page.getByRole("button", { name: /^Bœuf bourguignon\./ }).click();
    await page.mouse.move(0, 0);
  },
  "recipes-open": (page) => openRecipe(page),
  "recipes-steps": async (page) => {
    await openRecipe(page);
    await page.locator("label[for$='step-0']").click();
    await page.mouse.move(0, 0);
  },
  "recipes-plan": (page) => cardKey(page, "p"),
  "recipes-delete": (page) => cardKey(page, "Delete"),
  "recipes-edit": (page) => cardKey(page, "e"),
  "recipes-new": async (page) => {
    await page.getByRole("button", { name: /^New recipe/ }).click();
    await page.getByRole("button", { name: "Create recipe" }).click();
  },
  "recipes-tip": async (page) => {
    await page.getByRole("button", { name: /^Shakshuka: / }).focus();
  },
  "recipes-menu": async (page) => {
    const button = page.getByRole("button", {
      name: /^(Actions|More actions) for Dahl de lentilles corail/,
    });
    await button.focus();
    await page.waitForTimeout(300);
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: /^Duplicate/ }).waitFor();
  },
  "recipes-palette": async (page) => {
    await page.getByRole("button", { name: /^Commands/ }).click();
    await page.keyboard.type("lentil");
  },
  "ingredients-table": (page) => scrollToTable(page),
  "ingredients-compact": async (page) => {
    await page.getByRole("button", { name: /^Compact/ }).click();
    await page.mouse.move(0, 0); // or a row lights up
    await scrollToTable(page);
  },
  "ingredients-empty": async (page) => {
    await page.getByRole("searchbox").fill("pizza");
    await scrollToTable(page);
  },
  "ingredients-select": async (page) => {
    await scrollToTable(page);
    for (const name of [/ Avocat$/, / Baguette tradition$/, / Amandes$/])
      await page.getByRole("checkbox", { name }).click();
    await page.mouse.move(0, 0);
  },
  "ingredients-open": (page) => openFood(page, "lentil"),
  "ingredients-check": (page) => openFood(page, "vin rouge"),
  "ingredients-edit": (page) => rowKey(page, "vin rouge", "e"),
  "ingredients-new": async (page) => {
    await page.getByRole("button", { name: /^New ingredient/ }).click();
    await page.getByRole("button", { name: "Add ingredient" }).click();
  },
  "ingredients-import": async (page) => {
    await page.getByRole("button", { name: /^Import\b/ }).click();
    await page.getByRole("combobox", { name: /CIQUAL/ }).fill("flocons d");
    await page.waitForTimeout(500); // the search
    await page.keyboard.press("ArrowDown");
  },
  "ingredients-barcode": async (page) => {
    await page.getByRole("button", { name: /^Import\b/ }).click();
    await page.getByRole("button", { name: "Open Food Facts" }).click();
    await page.getByRole("button", { name: "Look up" }).waitFor();
  },
  "ingredients-compare": (page) => rowKey(page, "skyr", "c"),
  "ingredients-delete": (page) => rowKey(page, "concombre", "Delete"),
  "ingredients-replace": async (page) => {
    await rowKey(page, "skyr", "Delete");
    await page.locator("[role=radiogroup] label").first().click();
    await page.mouse.move(0, 0);
  },
  "ingredients-tip": async (page) => {
    await page.getByRole("button", { name: /^Comté: / }).focus();
  },
  "ingredients-menu": async (page) => {
    const button = page.getByRole("button", {
      name: /^(Actions|More actions) for Avocat/,
    });
    await button.focus();
    await page.waitForTimeout(300);
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: /^Duplicate/ }).waitFor();
  },
  "ingredients-palette": async (page) => {
    await page.getByRole("button", { name: /^Commands/ }).click();
    await page.keyboard.type("lentil");
  },
  "fridge-buy": (page) => page.getByRole("button", { name: /^To buy/ }).click(),
  "fridge-covered": (page) =>
    page
      .getByRole("button", { name: /Covered$/ })
      .first()
      .click(),
  "fridge-empty": (page) => page.getByRole("searchbox").fill("pizza"),
  "fridge-needed": (page) =>
    page
      .locator("[aria-haspopup=dialog]", { hasText: "recipes" })
      .first()
      .click(),
  "fridge-pick": async (page) => {
    await page.getByRole("button", { name: /^Add to stock/ }).click();
    await page
      .getByRole("searchbox", { name: "Find an ingredient" })
      .fill("la");
  },
  "fridge-add": async (page) => {
    await page.getByRole("button", { name: /^Add to stock/ }).click();
    await page
      .getByRole("searchbox", { name: "Find an ingredient" })
      .fill("lentilles corail");
    await page.keyboard.press("Enter");
    await page.getByRole("textbox", { name: "Amount" }).fill("500");
  },
  "fridge-edit": (page) =>
    page.getByRole("button", { name: /^Edit Skyr/ }).click(),
  "fridge-meal": (page) =>
    page
      .getByRole("button", { name: /^Curry de pois chiches/ })
      .first()
      .click(),
  "fridge-budget": (page) =>
    page.getByRole("button", { name: /^Whole plan/ }).click(),
  "fridge-toast": async (page) => {
    await page.getByRole("button", { name: /^Edit Skyr/ }).click();
    await page.getByRole("button", { name: "Remove" }).click();
  },
  "settings-impact": (page) => scrollTo(page, /^Impact on week/),
  "settings-history": (page) => scrollTo(page, "Target history"),
  "settings-about": (page) => scrollTo(page, "About this app"),
  "settings-draft": async (page) => {
    await page.getByRole("textbox", { name: "Calories" }).fill("1900");
    await page.getByRole("textbox", { name: "Body weight" }).fill("72");
    await page.getByRole("heading", { name: "Presets" }).click();
  },
  "settings-draft-impact": async (page) => {
    await page.getByRole("textbox", { name: "Calories" }).fill("1900");
    await scrollTo(page, /^Impact on week/);
  },
  "settings-percent": async (page) => {
    await page.getByRole("button", { name: "% of kcal", exact: true }).click();
    await page.getByRole("textbox", { name: "Protein" }).fill("120");
    await page.getByRole("heading", { name: "Presets" }).click();
  },
  "settings-dialog": (page) => openSettings(page),
  "settings-dialog-changed": async (page) => {
    await openSettings(page);
    await page.locator("label", { hasText: "English (Ireland)" }).click();
    await page.mouse.move(0, 0);
  },
  "settings-dialog-sources": async (page) => {
    await openSettings(page);
    await page.getByRole("tab", { name: /^Nutrition sources/ }).click();
    await page.mouse.move(0, 0);
  },
  "settings-leave": async (page) => {
    await page.getByRole("textbox", { name: "Calories" }).fill("1900");
    await page.getByRole("link", { name: /^Groceries/ }).click();
  },
  "settings-tip": async (page) => {
    await scrollTo(page, /^Impact on week/);
    await page.locator("[aria-label^='Saturday: ']").focus();
  },
  "settings-menu": async (page) => {
    await scrollTo(page, "Target history");
    await page.waitForTimeout(300);
    const button = page.getByRole("button", { name: /^More for Mon 28 Sep/ });
    await button.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: /^Copy as text/ }).waitFor();
  },
  "settings-palette": async (page) => {
    await page.getByRole("button", { name: /^Commands/ }).click();
    await page.keyboard.type("preview");
  },
  "settings-preview": async (page) => {
    await page.getByRole("button", { name: /Lean cut/ }).click();
    await page.mouse.move(0, 0);
  },
};
async function openSettings(page) {
  await page
    .locator("main")
    .getByRole("button", { name: /^Settings/ })
    .first()
    .click();
  await page.getByText("Live preview").waitFor();
}
async function rowKey(page, name, key) {
  await page.getByRole("searchbox").first().fill(name);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press(key);
}
async function openFood(page, name) {
  await page.getByRole("searchbox").fill(name);
  await page.keyboard.press("Enter");
}
function scrollToTable(page) {
  return page
    .getByRole("button", { name: /^Sort/ })
    .last()
    .evaluate((button) => button.scrollIntoView());
}
async function cardKey(page, key) {
  await page
    .getByRole("button", { name: /^Dahl de lentilles corail\./ })
    .focus();
  await page.keyboard.press(key);
}
async function openRecipe(page) {
  await page
    .getByRole("button", { name: /^Dahl de lentilles corail\./ })
    .click();
}
function scrollToLibrary(page) {
  return page
    .getByRole("button", { name: /^Sort/ })
    .first()
    .evaluate((button) => button.scrollIntoView());
}
async function openRowMenu(page, item) {
  const button = page.getByRole("button", { name: `Actions for ${item}` });
  await button.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300); // scrolling closes the prototype's menu
  await button.click({ force: true });
}
function scrollTo(page, name) {
  return page
    .getByRole("heading", { name })
    .evaluate((heading) => heading.scrollIntoView());
}
for (const view of Object.keys(OPENED)) PAGES[view] = PAGES[view.split("-")[0]];
const wanted = process.argv.slice(2);
const names = wanted.length
  ? Object.keys(PAGES).filter(
      (name) => wanted.includes(name.split("-")[0]) || wanted.includes(name),
    )
  : Object.keys(PAGES);
const unknown = wanted.filter((name) => !(name in PAGES));
if (unknown.length) throw new Error(`Unknown page: ${unknown.join(", ")}`);

const servers = SIZES.map(({ port }) =>
  spawn("node", ["apps/api/scripts/demo.ts"], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "inherit"],
  }),
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, // unset: Playwright's own browser
});

try {
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((ready, reject) => {
          server.stdout.once("data", ready);
          server.once("exit", () =>
            reject(new Error("The demo server stopped")),
          );
        }),
    ),
  );
  mkdirSync("compare", { recursive: true });
  await compareAll(names.filter((name) => !SAVES.includes(name)));
  for (const name of SAVES) if (names.includes(name)) await compareAll([name]);
} finally {
  await browser.close();
  for (const server of servers) server.kill();
}

/** Six views at a time: more of them fill the memory. */
async function compareAll(names) {
  for (let at = 0; at < names.length; at += 6)
    await Promise.all(
      names
        .slice(at, at + 6)
        .flatMap((name) => SIZES.map((size) => compare(name, size))),
    );
}

async function compare(name, { width, theme, port }) {
  const [left, right] = await Promise.all([
    shoot(
      pathToFileURL(`design/proposals/${name.split("-")[0]}.html`).href,
      width,
      theme,
      OPENED[name],
    ),
    shoot(`http://localhost:${port}${PAGES[name]}`, width, theme, OPENED[name]),
  ]);
  const page = await browser.newPage({
    viewport: { width: width * 2 + 16, height: 1100 },
  });
  await page.setContent(
    `<body style="margin:0;display:flex;gap:16px;background:red">
      <img src="${left.image}"><img src="${right.image}">`,
  );
  const file = `compare/${name}-${width}${theme === "dark" ? "-dark" : ""}.png`;
  writeFileSync(file, await page.screenshot());
  console.log([file, ...differences(name, left, right)].join("\n"));
}

function differences(name, { styles: wanted }, { styles: got }) {
  const lines = [];
  const missing = [];
  const isAccepted = (cls, key) =>
    [ACCEPTED[name.split("-")[0]], ACCEPTED[name]]
      .flat()
      .some(
        (known) =>
          known?.classes.includes(cls) && known.properties.includes(key),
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

async function shoot(url, width, colorScheme, open) {
  const page = await browser.newPage({
    viewport: { width, height: 1100 },
    reducedMotion: "reduce",
    colorScheme,
    serviceWorkers: "block",
  });
  await page.clock.setFixedTime(new Date("2026-10-23T16:10:00"));
  await page.goto(url, { waitUntil: "networkidle" });
  if (open) await open(page);
  await page.waitForTimeout(500); // the save
  // The opening animations, even on a busy computer. Not the messages: they last longer.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(({ effect }) => effect.getComputedTiming().endTime < 3000)
        .map((animation) => animation.finished),
    ).then(() => {}),
  );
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
      backdrop: css.backgroundImage,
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
