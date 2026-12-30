import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type starlight from '@astrojs/starlight';
import type { AstroUserConfig } from 'astro';

export const defaultBase = 'diff-base';

const ja = { label: '日本語', lang: 'ja' };
const en = { label: 'English', lang: 'en' };
const languages = {
	ja: { defaultLocale: 'ja', locales: { ja } },
	en: { defaultLocale: 'en', locales: { en } },
	'ja-en': { defaultLocale: 'ja', locales: { ja, en } },
};

export interface DiffFixtureOptions {
	sitePath?: string;
	plugin?: boolean;
	base?: string;
	baseBranch?: string | null;
	defaultVisible?: unknown;
	language?: keyof typeof languages;
	astroI18n?: AstroUserConfig['i18n'];
	starlightLocales?: Parameters<typeof starlight>[0]['locales'];
	buildFormat?: NonNullable<AstroUserConfig['build']>['format'];
	componentOverrides?: Partial<Record<'Header' | 'ThemeSelect', string>>;
	clientRouter?: boolean;
	sidebar?: Parameters<typeof starlight>[0]['sidebar'];
	externalDocs?: { docsDir: string; docsPattern: string[] };
}

async function writeSiteFile(root: string, path: string, source: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, source);
}

// The unchanged siblings make the insertion order of a deleted directory observable.
const japanesePages = {
	index: 'ホーム',
	'developer/design/overview': '設計',
	'developer/rules/index': 'ルール一覧',
	'developer/rules/development': '開発ルール',
	'developer/specs/overview': '仕様',
};

function astroConfig(options: DiffFixtureOptions) {
	const { language = 'ja', externalDocs, base = '', baseBranch = defaultBase } = options;
	const site = {
		title: externalDocs ? 'External docs' : 'Starlight Diff',
		...(externalDocs || options.astroI18n ? {} : languages[language]),
		...(options.starlightLocales ? { locales: options.starlightLocales } : {}),
		sidebar: options.sidebar,
		components: {
			...options.componentOverrides,
			...(options.clientRouter ? { Head: './src/components/ClientRouterHead.astro' } : {}),
		},
	};
	const plugin = {
		baseBranch: baseBranch ?? undefined,
		defaultVisible: options.defaultVisible,
		...externalDocs,
	};
	return `import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
${options.plugin === false ? '' : "import starlightDiff from 'starlight-diff';"}
export default defineConfig({
  base: ${JSON.stringify(base.endsWith('/') ? base.slice(0, -1) : base)},
  i18n: ${JSON.stringify(options.astroI18n)},
  build: ${JSON.stringify({ format: options.buildFormat })},
  cacheDir: './.astro/cache',
  vite: { cacheDir: './.astro/vite' },
  integrations: [starlight({ ...${JSON.stringify(site)}, plugins: [${options.plugin === false ? '' : `starlightDiff(${JSON.stringify(plugin)})`}] })],
});
`;
}

export async function createFixtureSite(root: string, options: DiffFixtureOptions) {
	const { language = 'ja', externalDocs } = options;
	const manifest = {
		private: true,
		type: 'module',
		dependencies: {
			astro: '*',
			'@astrojs/starlight': '*',
			...(options.plugin === false ? {} : { 'starlight-diff': '*' }),
		},
	};
	await writeSiteFile(root, 'package.json', JSON.stringify(manifest));
	await writeSiteFile(root, 'astro.config.mjs', astroConfig(options));
	const loader = externalDocs
		? `import { glob } from 'astro/loaders';
const loader = glob(${JSON.stringify({ base: externalDocs.docsDir, pattern: externalDocs.docsPattern })});`
		: `import { docsLoader } from '@astrojs/starlight/loaders';
const loader = docsLoader();`;
	await writeSiteFile(
		root,
		'src/content.config.ts',
		`import { defineCollection } from 'astro:content';
import { docsSchema } from '@astrojs/starlight/schema';
${loader}
export const collections = { docs: defineCollection({ loader, schema: docsSchema() }) };
`,
	);
	if (!externalDocs && language !== 'en') {
		for (const [path, title] of Object.entries(japanesePages)) {
			const content = `---\ntitle: ${title}\n---\n${title}\n`;
			await writeSiteFile(root, `src/content/docs/ja/${path}.md`, content);
		}
	}
	if (options.clientRouter) {
		await writeSiteFile(
			root,
			'src/components/ClientRouterHead.astro',
			`---
import { ClientRouter } from 'astro:transitions';
const { head } = Astro.locals.starlightRoute;
---
{head.map(({ tag: Tag, attrs, content }) => <Tag {...attrs} set:html={content} />)}
<ClientRouter />
`,
		);
	}
	return async function buildArgs(baseBranch?: string) {
		if (baseBranch === undefined || options.baseBranch === null) return [];
		const path = 'astro.build.config.mjs';
		await writeSiteFile(root, path, astroConfig({ ...options, baseBranch }));
		return ['--config', path];
	};
}
