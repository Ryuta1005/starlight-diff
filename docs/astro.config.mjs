import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import astroD2 from 'astro-d2';
import starlightDiff from 'starlight-diff';

export default defineConfig({
	redirects: { '/': '/en/' },
	integrations: [
		astroD2({ experimental: { useD2js: true } }),
		starlight({
			title: 'Starlight Diff',
			defaultLocale: 'en',
			locales: {
				en: { label: 'English', lang: 'en' },
				ja: { label: '日本語', lang: 'ja' },
			},
			plugins: [starlightDiff({ baseBranch: 'main' })],
		}),
	],
});
