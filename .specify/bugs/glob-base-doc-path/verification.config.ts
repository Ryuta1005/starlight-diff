import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "verification.spec.ts",
  timeout: 90_000,
  workers: 1,
  outputDir: "./verification-results",
  reporter: "list",
});
