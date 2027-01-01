import { defineConfig } from '@playwright/test';

const previewPort = Number(process.env.STARLIGHT_DIFF_TEST_PREVIEW_PORT ?? 43210);

export default defineConfig({
	testDir: './tests',
	fullyParallel: true,
	workers: process.env.CI ? undefined : 4,
	// Diff tests build a separate Astro site before opening it in the browser.
	timeout: 60_000,
	use: {
		baseURL: `http://127.0.0.1:${previewPort}`,
	},
	webServer: {
		// Keep the preview in the foreground without taking over a developer's Astro lock.
		command: `npm run preview --workspace example -- --ignore-lock --host 127.0.0.1 --port ${previewPort}`,
		url: `http://127.0.0.1:${previewPort}`,
		reuseExistingServer: !process.env.CI,
		timeout: 30_000,
	},
});
