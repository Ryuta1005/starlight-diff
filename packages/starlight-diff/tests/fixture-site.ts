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
	srcDir?: string;
	externalDocs?: { base?: string | URL; pattern: string | string[] };
	generateId?: boolean;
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
	};
	return `import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';

${externalDocs ? "import { source } from './docs-source.mjs';" : ''}
const plugin = { ...${JSON.stringify(plugin)}${externalDocs ? ', source' : ''} };
export default defineConfig({
  srcDir: ${JSON.stringify(options.srcDir ?? 'src')},
  base: ${JSON.stringify(base.endsWith('/') ? base.slice(0, -1) : base)},
  cacheDir: './.astro/cache',
  vite: { cacheDir: './.astro/vite' },
  integrations: [starlight({ ...${JSON.stringify(site)}, plugins: [starlightDiff(plugin)] })],
});
`;
}

export async function createFixtureSite(root: string, options: DiffFixtureOptions) {
	const { language = 'ja', externalDocs, srcDir = 'src', generateId } = options;
	const manifest = {
		private: true,
		type: 'module',
		dependencies: { astro: '*', '@astrojs/starlight': '*', 'starlight-diff': '*' },
	};
	await writeSiteFile(root, 'package.json', JSON.stringify(manifest));
	await writeSiteFile(root, 'astro.config.mjs', astroConfig(options));
	if (externalDocs) {
		const { base, pattern } = externalDocs;
		const baseCode =
			base instanceof URL ? `new URL(${JSON.stringify(base.href)})` : JSON.stringify(base);
		await writeSiteFile(
			root,
			'docs-source.mjs',
			`export const source = { base: ${baseCode}, pattern: ${JSON.stringify(pattern)} };\n`,
		);
	}
	const idOption = generateId
		? "generateId: ({ entry }) => entry.replace(/(^|\\/)([^/]+)\\.mdx?$/, '$1custom-$2')"
		: '';
	const loader = externalDocs
		? `import { glob } from 'astro/loaders';
import { source } from '../docs-source.mjs';
const loader = glob({ ...source${idOption ? `, ${idOption}` : ''} });`
		: `import { docsLoader } from '@astrojs/starlight/loaders';
const loader = docsLoader({ ${idOption} });`;
	await writeSiteFile(
		root,
		`${srcDir}/content.config.ts`,
		`import { defineCollection } from 'astro:content';
import { docsSchema } from '@astrojs/starlight/schema';
${loader}
export const collections = { docs: defineCollection({ loader, schema: docsSchema() }) };
`,
	);
	if (!externalDocs && language !== 'en') {
		for (const [path, title] of Object.entries(japanesePages)) {
			const content = `---\ntitle: ${title}\n---\n${title}\n`;
			await writeSiteFile(root, `${srcDir}/content/docs/ja/${path}.md`, content);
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
