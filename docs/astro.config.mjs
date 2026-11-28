import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';

export default defineConfig({
	redirects: { '/': '/ja/' },
	integrations: [
		starlight({
			title: 'Starlight Diff',
			defaultLocale: 'ja',
			locales: { ja: { label: '日本語', lang: 'ja' } },
			plugins: [starlightDiff({ baseBranch: 'main' })],
		}),
	],
});
