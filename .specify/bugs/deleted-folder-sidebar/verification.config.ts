import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../../../packages/starlight-diff/tests",
  testMatch: ["deleted-directory.spec.ts", "line-diff.spec.ts"],
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  outputDir: "./test-results",
  reporter: "list",
});
