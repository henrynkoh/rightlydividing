import { defineConfig } from "@playwright/test";

const port = process.env.SOUNDCARE_WEB_TEST_PORT ?? "3313";
const existingSite = process.env.SOUNDCARE_WEB_TEST_URL;
const baseURL = existingSite || `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/web-workspace.spec.ts",
  fullyParallel: true,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    launchOptions: { executablePath: process.env.SOUNDCARE_TEST_CHROME },
  },
  webServer: existingSite ? undefined : {
    command: `npm --prefix web run preview -- --port ${port} --strictPort`,
    url: baseURL,
    timeout: 30_000,
  },
});
