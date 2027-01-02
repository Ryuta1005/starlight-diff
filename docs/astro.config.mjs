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
			social: [
				{
					icon: 'github',
					label: 'GitHub',
					href: 'https://github.com/Ryuta1005/starlight-diff',
				},
				{
					icon: 'npm',
					label: 'npm',
					href: 'https://www.npmjs.com/package/starlight-diff',
				},
			],
			editLink: {
				baseUrl: 'https://github.com/Ryuta1005/starlight-diff/edit/main/docs/',
			},
			defaultLocale: 'en',
			locales: {
				en: { label: 'English', lang: 'en' },
				ja: { label: '日本語', lang: 'ja' },
			},
			sidebar: [{ autogenerate: { directory: '' } }],
			routeMiddleware: './src/designSidebar.ts',
			plugins: [
				starlightDiff({ baseBranch: config.baseBranch, defaultVisible: config.defaultVisible }),
			],
		}),
	],
});
