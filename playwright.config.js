import { defineConfig, devices } from "@playwright/test";

// CHROME_PATH lets you point at an already-installed Chrome/Chromium
// (used where Playwright's own browser download is not available).
const executablePath = process.env.CHROME_PATH || undefined;
const port = Number(process.env.E2E_PORT || 4173);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${port}/`,
    serviceWorkers: "block",
    launchOptions: { executablePath },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } } },
    { name: "phone", use: { ...devices["Pixel 7"], launchOptions: { executablePath } } },
  ],
  webServer: {
    command: `node tools/serve.mjs ${port} ${process.env.SITE_DIR || "."}`,
    url: `http://localhost:${port}/`,
    reuseExistingServer: !process.env.CI,
  },
});
