import base from "./playwright.config.ts";

// One part of the desktop tests, with its own API server and database: `npm run checks` runs
// several at once. It starts the demo server and the playground itself.
const part = Number(process.env.PART);
const port = 4184 + part;
export default {
  ...base,
  reporter: "line" as const,
  outputDir: `test-results/part-${part}`,
  use: { launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: {
    command: "node ../api/src/index.ts",
    url: `http://localhost:${port}/api/health`,
    env: {
      ...process.env,
      PORT: String(port),
      WEB_ROOT: "dist",
      DATABASE_PATH: `.e2e-data/part-${part}.db`,
    } as Record<string, string>,
  },
  projects: base.projects!.map((project) => ({
    ...project,
    use: { ...project.use, baseURL: `http://localhost:${port}` },
  })),
};
