import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for Vital Sync compact-bar layout tests.
 * Targets the local dev server only — no build step required.
 *
 * System dependencies required to run e2e tests in this Replit environment:
 *   libgbm.so.1 is provided by the mesa-libgbm Nix package; set LD_LIBRARY_PATH
 *   to include it before launching Playwright:
 *
 *     MESA_LIB=/nix/store/24w3s75aa2lrvvxsybficn8y3zxd27kp-mesa-libgbm-25.1.0/lib
 *     LD_LIBRARY_PATH="$MESA_LIB" npx playwright test --config playwright.config.ts
 *
 *   Outside Replit (standard Ubuntu) run `npx playwright install-deps chromium` first.
 *
 * The dev server must be running (pnpm --filter @workspace/vital-sync run dev)
 * before executing the e2e suite.
 */
export default defineConfig({
  testDir: './e2e',
  /* Each test file runs independently; no parallelism needed for the small suite */
  workers: 1,
  /* Fail fast — if the server isn't running the tests can't run */
  globalTimeout: 60_000,
  timeout: 30_000,
  retries: 0,

  use: {
    baseURL: 'http://localhost:24579',
    /* No screenshots by default — tests use explicit geometry assertions */
    screenshot: 'only-on-failure',
    trace: 'off',
    /* Do not use stored auth state — the /video page is public */
    storageState: undefined,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  /* Do NOT start a webServer — the dev server is already running via workflow */
});
