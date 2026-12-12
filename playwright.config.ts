import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3210);
/** Test-only Svix-style secret for `/api/webhooks/resend`. */
export const E2E_WEBHOOK_SECRET = "whsec_ZTJlLW9ubHktd2ViaG9vay1zZWNyZXQ=";

/** Browser smoke tests at 390px. Local DB is reset and seeded before the run (testing.md). */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices["iPhone 13"],
    browserName: "chromium",
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/privacy`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      CALENDAR_DRIVER: "fake",
      EMAIL_DRIVER: "smtp",
      APP_URL: `http://localhost:${PORT}`,
      E2E_LOGIN: "1",
      CRON_SECRET: "e2e-cron-secret",
      RESEND_WEBHOOK_SECRET: E2E_WEBHOOK_SECRET,
      AUTH_SECRET: "e2e-only-secret-not-for-production-use",
      TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
    },
  },
});
