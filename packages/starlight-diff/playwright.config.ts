import { defineConfig } from '@playwright/test';

const previewPort = 43210;

export default defineConfig({
	testDir: './tests',
	fullyParallel: true,
	use: {
		baseURL: `http://127.0.0.1:${previewPort}`,
	},
	webServer: {
		command: `npm run preview --workspace example -- --host 127.0.0.1 --port ${previewPort}`,
		url: `http://127.0.0.1:${previewPort}`,
		reuseExistingServer: false,
		timeout: 30_000,
	},
});
