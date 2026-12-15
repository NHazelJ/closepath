import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";

/**
 * #20 E2E: Playwright against `next build` + `next start` (docs/testing.md).
 *
 * - Database: closepath_test, wiped and seeded with the demo data before the run
 *   (e2e/global-setup.ts). `.env.test` locally; a DATABASE_URL already set (CI) wins.
 * - Build first with `npm run build`. Inside a Claude Code session the Turbopack build
 *   can't bind its worker port, so run it from a normal terminal. Don't use
 *   `next build --webpack`: it ships Tailwind unprocessed, so pages render unstyled.
 *   This config only starts the server.
 * - The server gets DATABASE_URL and BETTER_AUTH_URL from here, so they win over
 *   `.env.local` (the dev database) that `next start` would otherwise load.
 * - One browser (Chromium) and one worker: the specs share one seeded database.
 */
loadEnv({ path: ".env.test", quiet: true });

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      BETTER_AUTH_URL: BASE_URL,
      ...(process.env.BETTER_AUTH_SECRET
        ? { BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET }
        : {}),
    },
  },
});
