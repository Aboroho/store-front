import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end config.
 *
 * - `api` runs request-only specs (no browser binaries required) against the running
 *   storefront; it exercises the real cart → quote → order flow and idempotency.
 * - `chromium` runs the browser journeys. Those need `npx playwright install chromium`
 *   in an environment that can download the browser.
 *
 * The storefront and the BMS mock must both be reachable. Locally:
 *   npm run mock        (BMS on :4000)
 *   npm run dev         (storefront on :3000)
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'api',
      testMatch: /.*\.api\.spec\.ts/,
    },
    {
      name: 'chromium',
      testMatch: /.*\.ui\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://localhost:3000',
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
