import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3000);

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "de-CH",
    timezoneId: "Europe/Zurich",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    // Requires a production build (npm run build) and a migrated database.
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}/de`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { AUTH_RATE_LIMIT: "off", OFFERS_ENABLED: "true", OFFERS_CAR_INSURANCE_PARTNER: "mock", TYPE_DATA_SOURCE: "mock" },
  },
});
