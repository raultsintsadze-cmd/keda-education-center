import { defineConfig, devices } from "@playwright/test";

/**
 * E2E tests run against `next dev` on port 3100 with the keda_dev database (.env.development.local).
 * Rate limits are disabled for the test server; Mado has no AI key, so its button must be hidden.
 */
export default defineConfig({
  testDir: "tests/e2e",
  // Hard limits so a run can never hang: 60 s per test, 15 min for the whole run.
  timeout: 60_000,
  globalTimeout: 15 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: "npx.cmd next dev -p 3100",
    url: "http://localhost:3100/ka",
    timeout: 180_000,
    reuseExistingServer: false,
    env: { DISABLE_RATE_LIMIT: "1", ANTHROPIC_API_KEY: "", AI_GATEWAY_API_KEY: "", NEXT_PUBLIC_SITE_URL: "http://localhost:3100" },
  },
});
