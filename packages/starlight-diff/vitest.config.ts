import { defineConfig } from 'vitest/config';

export default defineConfig({
	root: new URL('.', import.meta.url).pathname,
	test: {
		include: ['src/**/*.test.ts'],
		exclude: ['tests/**', '**/node_modules/**', '**/dist/**'],
		coverage: {
			provider: 'v8',
			include: ['src/**/*.ts'],
			exclude: ['**/*.test.ts', '**/*.spec.ts', '**/*.d.ts'],
			reporter: ['text', 'html'],
		},
	},
});
