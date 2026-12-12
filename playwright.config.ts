import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (NFR-02, NFR-08, NFR-10): real browser against the running app and a seeded database.
 * Locally `npm run test:e2e` starts `npm run dev`; CI builds first and sets E2E_SERVER=start.
 * Emails are read from MAIL_OUTBOX_DIR (the app writes them there when no SMTP server is configured).
 */
const port = Number(process.env.E2E_PORT || 3100);
const baseURL = `http://localhost:${port}`;
process.env.MAIL_OUTBOX_DIR ||= "test-results/mail-outbox";
process.env.APP_URL ||= baseURL;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    // NFR-08: a 375 px phone screen
    { name: "mobile", use: { ...devices["iPhone SE"] } },
  ],
  webServer: {
    command: process.env.E2E_SERVER === "start" ? `npx next start -p ${port}` : `npx next dev -p ${port}`,
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      MAIL_OUTBOX_DIR: process.env.MAIL_OUTBOX_DIR,
      APP_URL: process.env.APP_URL,
      SMTP_HOST: "",
      AUTH_COOKIE_SECURE: "false",
    },
  },
});
