import { defineConfig } from 'vitest/config';

export default defineConfig({
	root: new URL('.', import.meta.url).pathname,
	test: {
		include: ['src/**/*.test.ts'],
		exclude: ['tests/**', '**/node_modules/**', '**/dist/**'],
	},
});
