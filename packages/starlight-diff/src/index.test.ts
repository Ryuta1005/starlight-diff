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
const collect = vi.mocked(collectChangedSources);
const finalConfig = {
	root: new URL('file:///final/'),
	srcDir: new URL('file:///final/custom/'),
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

function setupAstro(options: StarlightDiffConfig, command = 'build') {
	const {
		integration: { hooks },
	} = makeContext({}, options);
	const updateConfig = vi.fn();
	hooks['astro:config:setup']?.({ command, updateConfig, injectRoute: vi.fn() } as never);
	const plugins = updateConfig.mock.calls[0][0].vite.plugins as Array<{
		resolveId(id: string): string | undefined;
		load(id: string): string | undefined;
	}>;

	return {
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

	it('adds MarkdownContent and preserves other component overrides', () => {
		const { updateConfig, addRouteMiddleware } = makeContext(
			{ Footer: '/site/Footer.astro', PageTitle: '/site/PageTitle.astro' },
			{ baseBranch: 'baseline' },
		);
		const update = updateConfig.mock.calls[0][0];
		expect(update.components.Footer).toBe('/site/Footer.astro');
		expect(update.components.PageTitle).toBe('/site/PageTitle.astro');
		expect(update.components.MarkdownContent).toMatch(
			/packages\/starlight-diff\/src\/components\/MarkdownContent\.astro$/,
		);
		expect(addRouteMiddleware).toHaveBeenCalledOnce();
	});

	it('keeps the default components and never calls Git without a base branch', () => {
		const { addIntegration, addRouteMiddleware, updateConfig } = makeContext();
		expect(addIntegration).not.toHaveBeenCalled();
		expect(updateConfig).not.toHaveBeenCalled();
		expect(addRouteMiddleware).not.toHaveBeenCalled();
		expect(collect).not.toHaveBeenCalled();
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
		expect(collect).toHaveBeenCalledExactlyOnceWith(finalConfig, 'baseline', { locales: [] });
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
		expect(collect).toHaveBeenLastCalledWith(finalConfig, 'baseline', { locales: [] });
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

	it('passes docsDir to build and development diff modules', async () => {
		collect.mockResolvedValue([]);
		const build = setupAstro({ baseBranch: 'baseline', docsDir: '..' });
		await build.build();
		expect(collect).toHaveBeenCalledWith(finalConfig, 'baseline', {
			docsDir: '..',
			locales: [],
		});

		const dev = setupAstro({ baseBranch: 'baseline', docsDir: '..' }, 'dev');
		await dev.build();
		expect(collect).toHaveBeenLastCalledWith(finalConfig, 'baseline', {
			docsDir: '..',
			locales: [],
		});
		expect(dev.moduleSource(diffsId)).toContain('{ ...{"docsDir":".."}, sourcePath }');
		expect(dev.moduleSource(filesId)).toContain(
			'{ ...{"docsDir":".."}, filesOnly: true, locales: [] }',
		);
	});

	it('passes shared docsPattern to build and both development getters', async () => {
		collect.mockResolvedValue([]);
		const options = {
			baseBranch: 'baseline',
			docsDir: '..',
			docsPattern: ['**/*.md', '!viewer/**/*.md'],
		};
		for (const command of ['build', 'dev']) {
			const astro = setupAstro(options, command);
			await astro.build();
			expect(collect).toHaveBeenLastCalledWith(finalConfig, 'baseline', {
				docsDir: '..',
				docsPattern: options.docsPattern,
				locales: [],
			});
			if (command === 'dev') {
				const serialized = JSON.stringify({ docsDir: '..', docsPattern: options.docsPattern });
				expect(astro.moduleSource(diffsId)).toContain(`...${serialized}, sourcePath`);
				expect(astro.moduleSource(filesId)).toContain(`...${serialized}, filesOnly: true`);
			}
		}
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
