import { defineConfig, devices } from "@playwright/test";

// `npm run build` makes two builds: production (dist/, no playground) and
// preview (dist-playground/, ADR-0006). Production is served by the real API
// (`node ../api/src/index.ts`, ADR-0005) so the e2e suite exercises the same
// shape as Docker/Railway, with its own SQLite file. Only the desktop project
// uses it. The playground keeps using `vite preview`, since it has no API calls
// of its own.
export const PREVIEW = "http://localhost:4174";
const DESKTOP = "http://localhost:4175";
/** The prototype's data, in memory, at a fixed time: for the screenshots of the pages. */
export const DEMO = "http://localhost:4176";
const reuseExistingServer = !process.env.CI;

// E2E_DATABASE_PATH points the server at another DB, e.g. a restored backup for the
// restore drill (release.md §3). It then never reuses a server, which could be on a different DB.
const apiServer = (port: number, dbFile: string) => ({
  command: `node ../api/src/index.ts`,
  url: `http://localhost:${port}/api/health`,
  reuseExistingServer: reuseExistingServer && !process.env.E2E_DATABASE_PATH,
  env: {
    ...process.env,
    PORT: String(port),
    WEB_ROOT: "dist",
    DATABASE_PATH: process.env.E2E_DATABASE_PATH ?? `.e2e-data/${dbFile}`,
  } as Record<string, string>,
});

export default defineConfig({
  // One worker: the specs share one API server and SQLite file, and some wipe it.
  workers: 1,
  testDir: "e2e",
  forbidOnly: true,
  // Baselines are Linux renders made in CI; other OSes draw fonts differently, so only CI compares them.
  ignoreSnapshots: !process.env.CI,
  reporter: [["html", { open: "never" }], ["list"]],
  webServer: [
    apiServer(4175, "desktop.db"),
    {
      command: "node ../api/scripts/demo.ts",
      url: `${DEMO}/api/health`,
      reuseExistingServer,
      env: { ...process.env, PORT: "4176" } as Record<string, string>,
    },
    {
      command:
        "npm run preview -- --outDir dist-playground --port 4174 --strictPort",
      url: PREVIEW,
      reuseExistingServer,
    },
  ],
  projects: [
    {
      // Each spec runs once. Only the playground (fit + visual baselines) runs at both sizes;
      // the other specs set their own viewport (e.g. 390 px for an AC) or don't depend on it.
      name: "mobile",
      testMatch: ["playground.spec.ts", "ios-zoom.spec.ts"],
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "desktop",
      testIgnore: "ios-zoom.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        baseURL: DESKTOP,
      },
    },
  ],
});
