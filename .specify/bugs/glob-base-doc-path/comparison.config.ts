import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: `${process.env.COMPARISON_SNAPSHOT}/packages/starlight-diff/tests`,
  testMatch: "line-diff.spec.ts",
  grep: /shows current source differences without rebuilding in the dev server/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: "list",
});
