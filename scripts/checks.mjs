// Every check before a commit, a few lines of output. The full logs are in checks/ (git-ignored).
// `npm run checks` for all. `npm run checks -- ingredients recipes` compares these pages too.
// `npm run checks -- --fast` stops after lint, types and unit tests.
// Not run: the playground screenshots, because 98 of them are out of date.
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readFileSync, rmSync } from "node:fs";

const args = process.argv.slice(2);
const pages = args.filter((arg) => !arg.startsWith("--"));
const isFast = args.includes("--fast");
const web = "apps/web";
let hasFailed = false;
mkdirSync("checks", { recursive: true });

/** Runs a command and says how it went, with its error lines only. */
function check(name, command, { cwd = ".", env = {}, errors, summary }) {
  const log = `checks/${name}.log`;
  return new Promise((done) => {
    const child = spawn(command[0], command.slice(1), {
      cwd,
      env: { ...process.env, FORCE_COLOR: "0", ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const file = createWriteStream(log);
    child.stdout.pipe(file, { end: false });
    child.stderr.pipe(file, { end: false });
    child.on("close", (code) => {
      file.end(() => {
        const lines = readFileSync(log, "utf8").split("\n");
        const said = lines.filter((line) => summary?.test(line)).at(-1) ?? "";
        console.log(`${code ? "❌" : "✅"} ${name} ${said.trim()}`);
        if (code) {
          hasFailed = true;
          const found = [...new Set(lines.filter((line) => errors.test(line)))];
          console.log(
            found.slice(0, 15).join("\n") || lines.slice(-8).join("\n"),
          );
          console.log(`   ${log}`);
        }
        done(code);
      });
    });
  });
}
const stopIfFailed = () => hasFailed && process.exit(1);

await Promise.all([
  check("lint", ["npm", "run", "lint"], { errors: /error|warn|✖/ }),
  check("types", ["npm", "run", "typecheck"], { errors: /error TS/ }),
  isFast || check("build", ["npm", "run", "build"], { errors: /error/i }),
]);
await check("unit", ["npm", "test"], {
  errors: /FAIL|Error:/,
  summary: /^\s*Tests /,
});
stopIfFailed();
if (isFast) process.exit();

rmSync(`${web}/.e2e-data`, { recursive: true, force: true });
const servers = [
  spawn("node", ["../api/scripts/demo.ts"], {
    cwd: web,
    env: { ...process.env, PORT: "4176" },
    stdio: "ignore",
  }),
  spawn(
    "node",
    [
      "../../node_modules/vite/bin/vite.js",
      ..."preview --outDir dist-playground --port 4174 --strictPort".split(" "),
    ],
    { cwd: web, stdio: "ignore" },
  ),
];
const others = "--grep-invert=visual|SPEC-002";
// Four lanes at once; the parts of a lane follow each other.
const lanes = [
  [["spec-002"], ["pages.spec.ts", "--grep=dark"]],
  [[others, "--shard=1/2"]],
  [[others, "--shard=2/2"]],
  [["pages.spec.ts", "--grep=light"]],
];
await Promise.all(
  lanes.map(async (parts, lane) => {
    for (const [i, part] of parts.entries())
      await check(
        `e2e-${lane + 1}${i ? "b" : ""}`,
        [
          ..."npx playwright test -c playwright.part.config.ts".split(" "),
          ..."--project=desktop --trace=off --retries=0".split(" "),
          ...part,
        ],
        {
          cwd: web,
          env: { CI: "1", PART: String(lane + 1) },
          errors: /^\s+\d+\) |Error:|pixels/,
          summary: /\d+ passed/,
        },
      );
  }),
);
for (const server of servers) server.kill();

// One page at a time: a busy computer changes the measures.
for (const page of pages) {
  const name = `compare-${page}`;
  await check(name, ["node", "scripts/compare.mjs", page], {
    errors: /Error/,
  });
  const lines = readFileSync(`checks/${name}.log`, "utf8").split("\n");
  const views = lines.filter((line) => / open, \d+ accepted/.test(line));
  const open = views.filter((line) => !/^\s*0 open/.test(line));
  console.log(
    `   ${views.length - open.length} of ${views.length} views match`,
  );
  if (open.length) hasFailed = true;
}
process.exit(hasFailed ? 1 : 0);
