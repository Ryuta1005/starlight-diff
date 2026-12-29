import { fileURLToPath } from 'node:url';
import type { AstroConfig, AstroIntegration } from 'astro';
import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { planBodyDiff } from './body-diff.js';
import { collectChangedSources } from './git.js';
import starlightDiff, { type StarlightDiffConfig } from './index.js';

vi.mock('./git.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('./git.js')>()),
	collectChangedSources: vi.fn(),
}));
vi.mock('./body-diff.js', async (importOriginal) => {
	const bodyDiff = await importOriginal<typeof import('./body-diff.js')>();
	return { ...bodyDiff, planBodyDiff: vi.fn(bodyDiff.planBodyDiff) };
});

const diffsId = 'virtual:starlight-diff/diffs';
const filesId = 'virtual:starlight-diff/file-changes';
const configId = 'virtual:starlight-diff/config';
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
) {
	const updateConfig = vi.fn();
	const addIntegration = vi.fn();
	const addRouteMiddleware = hasRouteMiddleware ? vi.fn() : undefined;
	const logger = { info: vi.fn() };
	starlightDiff(options).hooks['config:setup']?.({
		config: { components },
		astroConfig: { root: new URL('file:///site/'), base: '/docs/' },
		updateConfig,
		addIntegration,
		addRouteMiddleware,
		logger,
	} as never);
	return {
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
) {
	const {
		integration: { hooks },
		updateConfig: updateStarlightConfig,
		addRouteMiddleware,
	} = makeContext(components, options);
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
		async build() {
			await hooks['astro:config:done']?.({ config: finalConfig } as never);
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
	vi.mocked(planBodyDiff).mockReset();
});

describe('starlightDiff', () => {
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

	it('rejects a non-boolean defaultVisible setting', () => {
		expect(() => starlightDiff({ defaultVisible: 'yes' as never })).toThrow(
			/defaultVisible.*boolean/,
		);
	});

	it.each([
		['build', true],
		['dev', true],
		['build', false],
		['dev', false],
	] as const)(
		'registers deleted routes in %s only with route middleware support (%s)',
		(command, hasRouteMiddleware) => {
			const { integration } = makeContext({}, { baseBranch: 'baseline' }, hasRouteMiddleware);
			const injectRoute = vi.fn();
			integration.hooks['astro:config:setup']?.({
				command,
				updateConfig: vi.fn(),
				injectRoute,
				injectScript: vi.fn(),
			} as never);
			if (hasRouteMiddleware) {
				expect(injectRoute).toHaveBeenCalledExactlyOnceWith({
					pattern: '/[...locale]/diff/deleted/[id]',
					entrypoint: new URL('./components/DeletedPage.astro', import.meta.url),
					prerender: command !== 'dev',
				});
			} else {
				expect(injectRoute).not.toHaveBeenCalled();
			}
		},
	);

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
			/packages\/starlight-diff\/src\/components\/MarkdownContent\.astro$/,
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
		expect(astro.updateStarlightConfig).not.toHaveBeenCalled();
		expect(astro.addRouteMiddleware).not.toHaveBeenCalled();
		expect(integration.hooks['astro:config:setup']).toBeDefined();
	});

	it('publishes source-specific body changes at build time', async () => {
		collect.mockResolvedValueOnce([
			{
				repoPath: 'site/custom/content/docs/a.md',
				sourcePath: 'custom/content/docs/a.md',
				before: '',
				after: 'first file\n',
			},
			{
				repoPath: 'site/custom/content/docs/b.md',
				sourcePath: 'custom/content/docs/b.md',
				before: '',
				after: 'second file\n',
			},
		]);
		const astro = setupAstro({ baseBranch: 'baseline' });
		const otherSite = setupAstro({ baseBranch: 'other' });
		expect(collect).not.toHaveBeenCalled();
		await astro.build();
		expect(collect).toHaveBeenCalledExactlyOnceWith(
			finalConfig.root,
			'baseline',
			{
				directory: fileURLToPath(new URL('content/docs/', finalConfig.srcDir)),
				pattern: '**/[^_]*.{md,mdx}',
			},
			undefined,
		);
		const moduleSource = astro.moduleSource(diffsId);
		assert.isDefined(moduleSource);
		const diffs = JSON.parse(moduleSource.slice('export default '.length, -1));
		expect(Object.keys(diffs)).toEqual(['custom/content/docs/a.md', 'custom/content/docs/b.md']);
		expect(diffs['custom/content/docs/a.md'].blocks.join(' ')).toContain('first file');
		expect(diffs['custom/content/docs/a.md'].blocks.join(' ')).not.toContain('second file');
		expect(diffs['custom/content/docs/b.md'].blocks.join(' ')).toContain('second file');
		expect(otherSite.moduleSource(diffsId)).toBe('export default {};');
	});

	it.each(['build', 'dev'])('exports autogenerated sections as an array in %s', async (command) => {
		collect.mockResolvedValue([]);
		const astro = setupAstro({ baseBranch: 'baseline' }, command);
		await astro.build();
		expect(collect).toHaveBeenLastCalledWith(
			finalConfig.root,
			'baseline',
			{
				directory: fileURLToPath(new URL('content/docs/', finalConfig.srcDir)),
				pattern: '**/[^_]*.{md,mdx}',
			},
			undefined,
		);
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

	it.each([
		{
			source: undefined,
			directory: new URL('content/docs/', finalConfig.srcDir),
			pattern: '**/[^_]*.{md,mdx}',
		},
		{ source: { pattern: '**/*.md' }, directory: finalConfig.root },
		{
			source: { base: '..', pattern: ['**/*.md', '!viewer/'] },
			directory: new URL('..', finalConfig.root),
		},
		{
			source: { base: new URL('file:///external/'), pattern: '**/*.md' },
			directory: new URL('file:///external/'),
		},
	])(
		'uses the final Astro root or explicit URL in both comparison paths ($source)',
		async ({ source, directory, pattern }) => {
			collect.mockResolvedValue([]);
			const options =
				source === undefined ? { baseBranch: 'baseline' } : { baseBranch: 'baseline', source };
			const expected = { directory: fileURLToPath(directory), pattern: source?.pattern ?? pattern };
			const build = setupAstro(options);
			await build.build();
			expect(collect).toHaveBeenLastCalledWith(finalConfig.root, 'baseline', expected, undefined);

			const dev = setupAstro(options, 'dev');
			await dev.build();
			const serialized = JSON.stringify(expected);
			expect(dev.moduleSource(diffsId)).toContain(`${serialized}, { sourcePath }`);
			expect(dev.moduleSource(filesId)).toContain(`${serialized}, { filesOnly: true`);
			expect(dev.moduleSource(configId)).not.toContain(serialized);
		},
	);

	it.each([
		{ options: { docsDir: undefined }, keys: 'docsDir' },
		{ options: { docsPattern: [] }, keys: 'docsPattern' },
		{
			options: {
				baseBranch: 'baseline',
				docsDir: '.',
				docsPattern: [],
				source: { pattern: '**/*.md' },
			},
			keys: 'docsDir, docsPattern',
		},
	])(
		'reports retired keys even when their values are empty or source is present ($keys)',
		({ options, keys }) => {
			// These are JavaScript callers using the retired options.
			expect(() => starlightDiff(options as StarlightDiffConfig)).toThrow(`${keys} removed`);
		},
	);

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

	it('identifies the branch and original source when rendering fails', async () => {
		const failure = new Error('body diff failed');
		collect.mockResolvedValueOnce([
			{
				repoPath: 'nested/src/content/docs/item.md',
				sourcePath: 'src/content/docs/item.md',
				before: '',
				after: '',
			},
		]);
		vi.mocked(planBodyDiff).mockImplementationOnce(() => {
			throw failure;
		});
		await expect(setupAstro({ baseBranch: 'baseline' }).build()).rejects.toThrow(
			/baseline.*prepare body diff.*nested\/src\/content\/docs\/item\.md.*body diff failed/,
		);
	});

	it('publishes an empty mapping after a successful empty comparison', async () => {
		collect.mockResolvedValueOnce([]);
		const astro = setupAstro({ baseBranch: 'baseline' });
		await astro.build();
		expect(astro.moduleSource(diffsId)).toBe('export default {};');
	});
});
