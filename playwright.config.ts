import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const port = process.env.SOUNDCARE_E2E_PORT ?? "3310";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/workspace.spec.ts",
  fullyParallel: true,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    launchOptions: { executablePath: process.env.SOUNDCARE_TEST_CHROME },
  },
  webServer: {
    command: `npm start -- --port ${port}`,
    url: `${baseURL}/soundcare`,
    env: {
      SOUNDCARE_DATA_DIR: mkdtempSync(join(tmpdir(), "soundcare-e2e-")),
      SOUNDCARE_CHROME: "",
      SOUNDCARE_SLACK_WEBHOOK_URL: "",
    },
    timeout: 60_000,
  },
});
