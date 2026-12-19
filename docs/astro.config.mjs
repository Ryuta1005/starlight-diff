import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import astroD2 from 'astro-d2';
import starlightDiff from 'starlight-diff';

const environments = {
	githubPages: {
		site: 'https://ryuta1005.github.io',
		base: '/starlight-diff',
		baseBranch: 'demo/base',
		defaultVisible: true,
	},
	local: {
		site: undefined,
		base: '',
		baseBranch: 'main',
		defaultVisible: true,
	},
};

const config =
	environments[process.env.BUILD_FOR_GITHUB_PAGES === 'true' ? 'githubPages' : 'local'];

export default defineConfig({
	site: config.site,
	base: config.base,
	redirects: { '/': `${config.base}/en/` },
	integrations: [
		astroD2({ experimental: { useD2js: true } }),
		starlight({
			title: 'Starlight Diff',
			defaultLocale: 'en',
			locales: {
				en: { label: 'English', lang: 'en' },
				ja: { label: '日本語', lang: 'ja' },
			},
			plugins: [
				starlightDiff({ baseBranch: config.baseBranch, defaultVisible: config.defaultVisible }),
			],
		}),
	],
});
