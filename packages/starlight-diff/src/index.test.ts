import { fileURLToPath } from 'node:url';
import type { AstroConfig, AstroIntegration } from 'astro';
import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectChangedSources } from './comparison/git/git-source-adapter';
import starlightDiff, { type StarlightDiffConfig } from './index';

vi.mock('./comparison/git/git-source-adapter', async (importOriginal) => ({
	...(await importOriginal<typeof import('./comparison/git/git-source-adapter')>()),
	collectChangedSources: vi.fn(),
}));
const diffsId = 'virtual:starlight-diff/diffs';
const filesId = 'virtual:starlight-diff/file-changes';
const routingId = 'virtual:starlight-diff/starlight-routing';
const configId = 'virtual:starlight-diff/config';
const clientId = 'virtual:starlight-diff/client';
const markdownId = 'virtual:starlight-diff/markdown-content';
const originalComponentsId = 'virtual:starlight-diff/original-components';
const collect = vi.mocked(collectChangedSources);
const finalConfig = {
	root: new URL('file:///final/'),
	srcDir: new URL('file:///final/custom/'),
	base: '/docs/',
	build: { format: 'directory' },
	trailingSlash: 'always',
} as AstroConfig;

function makeContext(
	components: Record<string, string> = {},
	options: StarlightDiffConfig = {},
	hasRouteMiddleware = true,
	site: { base?: string; locales?: Record<string, { label: string; lang: string }> } = {},
) {
	const updateConfig = vi.fn();
	const addIntegration = vi.fn();
	const addRouteMiddleware = hasRouteMiddleware ? vi.fn() : undefined;
	const logger = { info: vi.fn() };
	const hastPlugins: unknown[] = [];
	starlightDiff(options).hooks['config:setup']?.({
		config: { components, locales: site.locales },
		astroConfig: {
			markdown: { processor: { name: 'satteri', options: { hastPlugins } } },
			srcDir: new URL('file:///site/src/'),
			root: new URL('file:///site/'),
			base: site.base ?? '/docs/',
		},
		updateConfig,
		addIntegration,
		addRouteMiddleware,
		logger,
	} as never);
	return {
		hastPlugins,
		updateConfig,
		logger,
		addIntegration,
		addRouteMiddleware,
		integration: addIntegration.mock.calls[0]?.[0] as AstroIntegration,
	};
}

function setupAstro(
	options: StarlightDiffConfig,
	command = 'build',
	components: Record<string, string> = {},
	site?: Parameters<typeof makeContext>[3],
) {
	const {
		integration: { hooks },
		updateConfig: updateStarlightConfig,
		addRouteMiddleware,
	} = makeContext(components, options, true, site);
	const updateConfig = vi.fn();
	const injectScript = vi.fn();
	hooks['astro:config:setup']?.({
		command,
		updateConfig,
		injectRoute: vi.fn(),
		injectScript,
	} as never);
	const plugins = updateConfig.mock.calls[0][0].vite.plugins as Array<{
		resolveId(id: string): string | undefined;
		load(id: string): string | undefined;
	}>;

	return {
		updateStarlightConfig,
		addRouteMiddleware,
		injectScript,
		async build(config = finalConfig) {
			await hooks['astro:config:done']?.({ config } as never);
			await hooks['astro:build:start']?.({} as never);
		},
		moduleSource(id: string) {
			for (const plugin of plugins) {
				const resolved = plugin.resolveId(id);
				if (resolved) {
					expect(resolved).toBe(`\0${id}`);
					return plugin.load(resolved);
				}
			}
		},
	};
}

beforeEach(() => {
	collect.mockReset();
});

describe('starlightDiff', () => {
	it('only registers source positions when comparison is enabled', () => {
		expect(makeContext().hastPlugins).toEqual([]);
		expect(makeContext({}, { baseBranch: 'baseline' }).hastPlugins).toEqual([expect.any(Function)]);
	});

	it.each([
		{ label: 'true', options: { baseBranch: 'baseline', defaultVisible: true }, expected: true },
		{ label: 'false', options: { baseBranch: 'baseline', defaultVisible: false }, expected: false },
		{ label: 'omitted', options: { baseBranch: 'baseline' }, expected: true },
	])('normalizes defaultVisible=$label into browser config', async ({ options, expected }) => {
		collect.mockResolvedValue([]);
		const astro = setupAstro(options);
		await astro.build();
		const source = astro.moduleSource(configId);
		assert.isDefined(source);
		expect(JSON.parse(source.slice('export default '.length, -1))).toMatchObject({
			comparisonEnabled: true,
			defaultVisible: expected,
		});
	});

	it('passes a single docsPattern string to the comparison as a one-element array', async () => {
		collect.mockResolvedValueOnce([]);
		const astro = setupAstro({ baseBranch: 'baseline', docsPattern: 'guides/**/*.md' });

		await astro.build();

		expect(collect).toHaveBeenCalledExactlyOnceWith(finalConfig, 'baseline', {
			docsPattern: ['guides/**/*.md'],
		});
	});

	it.each([
		{ config: { docsDir: false }, key: 'docsDir' },
		{ config: { docsPattern: ['*.md', null] }, key: 'docsPattern' },
		{ config: { docsPattern: 123 }, key: 'docsPattern' },
	])('rejects invalid $key in $config', ({ config, key }) => {
		expect(() => starlightDiff(config as never)).toThrow(key);
	});

	it('rejects a non-boolean defaultVisible setting', () => {
		expect(() => starlightDiff({ defaultVisible: 'yes' as never })).toThrow(
			/defaultVisible.*boolean/,
		);
	});

	function deletedRoute(command: string, hasRouteMiddleware: boolean) {
		const { integration } = makeContext({}, { baseBranch: 'baseline' }, hasRouteMiddleware);
		const injectRoute = vi.fn();
		integration.hooks['astro:config:setup']?.({
			command,
			updateConfig: vi.fn(),
			injectRoute,
			injectScript: vi.fn(),
		} as never);
		return injectRoute;
	}

	it.each([
		{ command: 'build', prerender: true },
		{ command: 'dev', prerender: false },
	])('registers deleted routes in $command', ({ command, prerender }) => {
		expect(deletedRoute(command, true)).toHaveBeenCalledExactlyOnceWith({
			pattern: '/[...locale]/diff/deleted/[id]',
			entrypoint: new URL('./deleted-pages/DeletedPage.astro', import.meta.url),
			prerender,
		});
	});
	it.each(['build', 'dev'])('omits deleted routes without middleware support in %s', (command) => {
		expect(deletedRoute(command, false)).not.toHaveBeenCalled();
	});

	it('wraps Header and ThemeSelect while preserving the original component overrides', async () => {
		const { updateConfig, addRouteMiddleware } = makeContext(
			{
				Footer: '/site/Footer.astro',
				PageTitle: '/site/PageTitle.astro',
				Header: '/site/Header.astro',
				ThemeSelect: '/site/ThemeSelect.astro',
			},
			{ baseBranch: 'baseline' },
		);
		const update = updateConfig.mock.calls[0][0];
		expect(update.components.Footer).toBe('/site/Footer.astro');
		expect(update.components.PageTitle).toBe('/site/PageTitle.astro');
		expect(update.components.Header).toMatch(/\/components\/Header\.astro$/);
		expect(update.components.ThemeSelect).toMatch(/\/components\/ThemeSelect\.astro$/);
		expect(update.components.MarkdownContent).toMatch(
			/packages\/starlight-diff\/src\/presentation\/starlight\/components\/MarkdownContent\.astro$/,
		);
		expect(addRouteMiddleware).toHaveBeenCalledOnce();

		const astro = setupAstro({ baseBranch: 'baseline', defaultVisible: false }, 'build', {
			Header: './Header.astro',
			ThemeSelect: './ThemeSelect.astro',
		});
		collect.mockResolvedValue([]);
		await astro.build();
		const configSource = astro.moduleSource(configId);
		assert.isDefined(configSource);
		expect(JSON.parse(configSource.slice('export default '.length, -1))).toEqual({
			comparisonEnabled: true,
			defaultVisible: false,
			base: '/docs/',
			storageKey: 'starlight-diff:/docs/:body-visible',
		});
		expect(astro.injectScript).toHaveBeenCalledTimes(2);
		expect(astro.injectScript).toHaveBeenNthCalledWith(
			1,
			'head-inline',
			expect.stringContaining('dataset.starlightDiff'),
		);
		expect(astro.injectScript).toHaveBeenNthCalledWith(
			2,
			'page',
			expect.stringContaining('virtual:starlight-diff/client'),
		);
		const componentsSource = astro.moduleSource(originalComponentsId);
		assert.isDefined(componentsSource);
		expect(componentsSource).toContain('/site/Header.astro');
		expect(componentsSource).toContain('/site/ThemeSelect.astro');
	});

	it('provides disabled virtual configuration without registering comparison features', async () => {
		const { addIntegration, addRouteMiddleware, updateConfig, integration } = makeContext({
			Header: '/site/Header.astro',
			ThemeSelect: '/site/ThemeSelect.astro',
		});
		expect(addIntegration).toHaveBeenCalledOnce();
		expect(updateConfig).not.toHaveBeenCalled();
		expect(addRouteMiddleware).not.toHaveBeenCalled();
		expect(collect).not.toHaveBeenCalled();

		const astro = setupAstro({}, 'build', {
			Header: '/site/Header.astro',
			ThemeSelect: '/site/ThemeSelect.astro',
		});
		await astro.build();
		const configSource = astro.moduleSource(configId);
		assert.isDefined(configSource);
		expect(JSON.parse(configSource.slice('export default '.length, -1))).toEqual({
			comparisonEnabled: false,
		});
		expect(astro.injectScript).not.toHaveBeenCalled();
		expect(astro.moduleSource(originalComponentsId)).toBeUndefined();
		expect(astro.moduleSource(clientId)).toBeUndefined();
		expect(astro.moduleSource(markdownId)).toBeUndefined();
		expect(astro.moduleSource(routingId)).toBeUndefined();
		expect(astro.updateStarlightConfig).not.toHaveBeenCalled();
		expect(astro.addRouteMiddleware).not.toHaveBeenCalled();
		expect(integration.hooks['astro:config:setup']).toBeDefined();
	});

	it('generates client code that initializes the toggle controller with virtual config', () => {
		const astro = setupAstro({ baseBranch: 'baseline' });
		const controller = fileURLToPath(
			new URL('./presentation/browser/toggle-controller.ts', import.meta.url),
		);
		const client = astro.moduleSource(clientId);

		expect(client).toContain(
			`import { initializeToggleController } from ${JSON.stringify(controller)};`,
		);
		expect(client).toContain(`import config from "${configId}";`);
		expect(client).toContain('initializeToggleController(config);');
	});

	it('re-exports the original Markdown renderer resolved relative to the site root', () => {
		const astro = setupAstro({ baseBranch: 'baseline' }, 'build', {
			MarkdownContent: './src/MarkdownContent.astro',
		});
		const renderer = fileURLToPath(new URL('file:///site/src/MarkdownContent.astro'));

		expect(astro.moduleSource(markdownId)).toBe(
			`export { default } from ${JSON.stringify(renderer)};`,
		);
	});

	it('uses a root storage key and publishes deleted sources in the shared comparison', async () => {
		const englishMarkdown = 'English guide\n';
		const japaneseMarkdown = '---\nslug: "ja/archived-guide"\n---\n日本語のガイド\n';
		collect.mockResolvedValueOnce([
			{
				sourcePath: 'custom/content/docs/root/guide.md',
				before: englishMarkdown,
				kind: 'deleted',
			},
			{
				sourcePath: 'custom/content/docs/ja/guide.md',
				before: japaneseMarkdown,
				kind: 'deleted',
			},
		]);
		const astro = setupAstro(
			{ baseBranch: 'baseline' },
			'build',
			{},
			{
				base: '/',
				locales: { root: { label: 'English', lang: 'en' }, ja: { label: '日本語', lang: 'ja' } },
			},
		);
		await astro.build();

		const moduleSource = astro.moduleSource(diffsId);
		assert.isDefined(moduleSource);
		const serialized = moduleSource.match(/^const changes = (.*);$/m);
		assert.isNotNull(serialized);
		expect(JSON.parse(serialized[1])).toEqual({
			diffs: {},
			deleted: [
				{
					path: 'root/guide.md',
					sourcePath: 'custom/content/docs/root/guide.md',
					markdown: englishMarkdown,
				},
				{
					path: 'ja/guide.md',
					sourcePath: 'custom/content/docs/ja/guide.md',
					markdown: japaneseMarkdown,
				},
			],
		});
		expect(astro.injectScript).toHaveBeenCalledWith(
			'head-inline',
			expect.stringContaining('"storageKey":"starlight-diff:/:body-visible"'),
		);
	});

	it.each([
		{ format: 'file', fileOutput: true },
		{ format: 'directory', fileOutput: false },
		{ format: 'preserve', fileOutput: false },
	] as const)(
		'exports fileOutput=$fileOutput for the final $format build format',
		async ({ format, fileOutput }) => {
			collect.mockResolvedValue([]);
			const astro = setupAstro({ baseBranch: 'baseline' });
			await astro.build({ ...finalConfig, build: { ...finalConfig.build, format } });

			expect(astro.moduleSource(routingId)).toContain(`export const fileOutput = ${fileOutput};`);
		},
	);

	it('isolates the build results of two sites', async () => {
		collect.mockResolvedValueOnce([{ kind: 'added', sourcePath: 'a.md' }]);
		const astro = setupAstro({ baseBranch: 'baseline' });
		const otherSite = setupAstro({ baseBranch: 'other' });
		expect(collect).not.toHaveBeenCalled();
		await astro.build();
		expect(collect).toHaveBeenCalledExactlyOnceWith(finalConfig, 'baseline', {});
		expect(astro.moduleSource(diffsId)).toContain('{"a.md":"new-page"}');
		expect(otherSite.moduleSource(diffsId)).toContain('"diffs":{}');
	});

	it.each(['build', 'dev'])('exports autogenerated sections as an array in %s', async (command) => {
		collect.mockResolvedValue([]);
		const astro = setupAstro({ baseBranch: 'baseline' }, command);
		await astro.build();
		expect(collect).toHaveBeenLastCalledWith(finalConfig, 'baseline', {});
		const moduleSource = astro.moduleSource(filesId);
		assert.isDefined(moduleSource);
		const serialized = '[{"directory":"","parents":[],"collapsed":false}]';
		expect(moduleSource).toContain(`export const autogeneratedSections = ${serialized};`);
		const exported = moduleSource.match(/export const autogeneratedSections = (.*);/);
		assert.isNotNull(exported);
		const sections = JSON.parse(exported[1]);
		expect(Array.isArray(sections)).toBe(true);
		expect(sections).toEqual([{ directory: '', parents: [], collapsed: false }]);
	});

	it('escapes unsafe development comparison values before generating JavaScript', async () => {
		collect.mockResolvedValue([]);
		const payload = `</script>\u2028\u2029`;
		const dev = setupAstro({ baseBranch: payload, docsDir: payload, docsPattern: payload }, 'dev');
		await dev.build();
		const source = dev.moduleSource(diffsId);
		assert.isDefined(source);
		expect(source).toContain('\\u003C/script\\u003E\\u2028\\u2029');
		expect(source).not.toContain('<');
	});

	it('shares the selected document comparison between the development body and sidebar', async () => {
		const selection = { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**/*.md'] };
		const options = { baseBranch: 'baseline', ...selection };
		const build = setupAstro(options);
		collect.mockResolvedValue([]);
		await build.build();
		expect(collect).toHaveBeenCalledExactlyOnceWith(finalConfig, 'baseline', selection);
		const dev = setupAstro(options, 'dev');
		await dev.build();
		expect(dev.moduleSource(diffsId)).toContain(JSON.stringify(selection));
		expect(dev.moduleSource(filesId)).toContain(diffsId);
	});

	it('logs when initialized by Starlight', () => {
		const { logger } = makeContext();
		expect(logger.info).toHaveBeenCalledWith('Plugin loaded.');
	});
});

describe('diff build outcomes', () => {
	it.each(['', '  '])(
		'rejects the blank base branch %j before invoking Git',
		async (baseBranch) => {
			await expect(setupAstro({ baseBranch }).build()).rejects.toThrow(
				/baseBranch.*non-empty local branch name/,
			);
			expect(collect).not.toHaveBeenCalled();
		},
	);

	it('propagates comparison failures', async () => {
		const failure = new Error('comparison failed');
		collect.mockRejectedValueOnce(failure);
		await expect(setupAstro({ baseBranch: 'baseline' }).build()).rejects.toBe(failure);
	});

	it('publishes an empty mapping after a successful empty comparison', async () => {
		collect.mockResolvedValueOnce([]);
		const astro = setupAstro({ baseBranch: 'baseline' });
		await astro.build();
		expect(astro.moduleSource(diffsId)).toContain('"diffs":{}');
	});
});
