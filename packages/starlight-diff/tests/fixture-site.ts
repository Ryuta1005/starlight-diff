import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type starlight from '@astrojs/starlight';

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
	base?: string;
	baseBranch?: string | null;
	defaultVisible?: unknown;
	language?: keyof typeof languages;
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
		...(externalDocs ? {} : languages[language]),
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
import starlightDiff from 'starlight-diff';

const plugin = ${JSON.stringify(plugin)};
export default defineConfig({
  base: ${JSON.stringify(base.endsWith('/') ? base.slice(0, -1) : base)},
  cacheDir: './.astro/cache',
  vite: { cacheDir: './.astro/vite' },
  integrations: [starlight({ ...${JSON.stringify(site)}, plugins: [starlightDiff(plugin)] })],
});
`;
}

export async function createFixtureSite(root: string, options: DiffFixtureOptions) {
	const { language = 'ja', externalDocs } = options;
	const manifest = {
		private: true,
		type: 'module',
		dependencies: { astro: '*', '@astrojs/starlight': '*', 'starlight-diff': '*' },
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
	const localJapanesePages = Object.entries(japanesePages).filter(
		() => !externalDocs && language !== 'en',
	);
	for (const [path, title] of localJapanesePages) {
		const content = `---\ntitle: ${title}\n---\n${title}\n`;
		await writeSiteFile(root, `src/content/docs/ja/${path}.md`, content);
	}
	const clientRouterFile = options.clientRouter
		? [
				{
					path: 'src/components/ClientRouterHead.astro',
					source: `---
import { ClientRouter } from 'astro:transitions';
const { head } = Astro.locals.starlightRoute;
---
{head.map(({ tag: Tag, attrs, content }) => <Tag {...attrs} set:html={content} />)}
<ClientRouter />
`,
				},
			]
		: [];
	for (const { path, source } of clientRouterFile) await writeSiteFile(root, path, source);
	return async function buildArgs(baseBranch?: string) {
		const overrideBuildConfig = async () => {
			const path = 'astro.build.config.mjs';
			await writeSiteFile(root, path, astroConfig({ ...options, baseBranch }));
			return ['--config', path];
		};
		const buildConfigActions = {
			reuse: async () => [],
			override: overrideBuildConfig,
		};
		const action = baseBranch === undefined || options.baseBranch === null ? 'reuse' : 'override';
		return buildConfigActions[action]();
	};
}
