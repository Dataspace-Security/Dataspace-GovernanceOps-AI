import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * Golden-path e2e config. Specs live in e2e/*.spec.ts (vitest only picks up
 * *.test.ts, so the two suites never collide). In CI the app is built first;
 * locally `npm run e2e` boots `next start` and reuses an already-running dev
 * server if present.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["html"], ["list"]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // Deterministic OTP for the DPR two-phase intake spec. The server only
    // honours this when email sending is disabled (no ZEPTOMAIL_API_KEY), so it
    // can never weaken a real deployment.
    //
    // API-14: the connectors' synthetic "mock" evidence is gated behind
    // CONNECTOR_MOCK (never enabled in production). The e2e golden paths
    // exercise the integrations demo flow, so the test server opts in here —
    // these env vars are passed straight to the web-server process.
    env: { E2E_FIXED_OTP: "000000", CONNECTOR_MOCK: "1" },
  },
});
