import { defineConfig } from "@playwright/test";
import packageConfig from "../../../packages/starlight-diff/playwright.config.js";

export default defineConfig({
  ...packageConfig,
  testDir: ".",
  testMatch: "full-verification.spec.ts",
  timeout: 90_000,
  workers: 1,
  fullyParallel: false,
  outputDir: "./formal-verification-results",
  reporter: "list",
  webServer: {
    ...packageConfig.webServer,
    reuseExistingServer: true,
  },
});
