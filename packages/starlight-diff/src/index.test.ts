import { fileURLToPath } from 'node:url';
import { compileFunction } from 'node:vm';
import type { HookParameters as StarlightHook } from '@astrojs/starlight/types';
import type { AstroConfig, HookParameters as AstroHook } from 'astro';
import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChangeType, Document, LineRange } from './domain/document/api';
import { type ComparisonResult, compareDocuments } from './features/comparison/api';
import starlightDiff, { type StarlightDiffConfig } from './index';
import type { createVirtualModules } from './integration/astro/infrastructure/virtual-modules/create-virtual-modules';
import { restoreDocument } from './integration/astro/infrastructure/virtual-modules/restore-document';
import { createDocumentReader } from './integration/astro/runtime/create-document-reader';
import { perRequest } from './integration/astro/runtime/per-request';

vi.mock('./features/comparison/api', async (importOriginal) => ({
	...(await importOriginal<typeof import('./features/comparison/api')>()),
	compareDocuments: vi.fn(),
}));
const documentsId = 'virtual:starlight-diff/documents';
const readerId = 'virtual:starlight-diff/document-reader';
const routingId = 'virtual:starlight-diff/starlight-routing';
const configId = 'virtual:starlight-diff/config';
const clientId = 'virtual:starlight-diff/client';
const markdownId = 'virtual:starlight-diff/markdown-content';
const originalComponentsId = 'virtual:starlight-diff/original-components';
const prepare = vi.mocked(compareDocuments);
const finalConfig = {
	root: new URL('file:///final/'),
	srcDir: new URL('file:///final/custom/'),
	base: '/docs/',
	build: { format: 'directory' },
	trailingSlash: 'always',
} as AstroConfig;

type StarlightSetup = StarlightHook<'config:setup'>;
type AstroSetup = AstroHook<'astro:config:setup'>;
type DocumentsModule = {
	default(locals: object): ComparisonResult | Promise<ComparisonResult>;
};

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

function modifiedChange(document: Document | undefined) {
	if (!document) throw new Error('Expected restored document');
	const change = document.getDocumentChange();
	if (change?.type !== ChangeType.Modified) throw new Error('Expected restored modified change');
	return change;
}
interface Site {
	components?: Record<string, string>;
	hasRouteMiddleware?: boolean;
	base?: string;
	processor?: Pick<AstroConfig['markdown']['processor'], 'name' | 'options'>;
}

function setupStarlight(
	options: StarlightDiffConfig,
	{
		components = {},
		hasRouteMiddleware = true,
		base = '/docs/',
		processor = { name: 'satteri', options: { hastPlugins: [] } },
	}: Site = {},
) {
	const updateConfig = vi.fn<StarlightSetup['updateConfig']>();
	const addIntegration = vi.fn<StarlightSetup['addIntegration']>();
	const addRouteMiddleware = hasRouteMiddleware
		? vi.fn<StarlightSetup['addRouteMiddleware']>()
		: undefined;
	const logger: Pick<StarlightSetup['logger'], 'info'> = { info: vi.fn() };
	// Supply only the parts of the framework contexts consumed by the plugin.
	const setup = starlightDiff(options).hooks['config:setup'];
	assert.isDefined(setup);
	const context: Partial<StarlightSetup> = {
		config: { title: 'Docs', components },
		astroConfig: {
			markdown: { processor },
			srcDir: new URL('file:///site/src/'),
			root: new URL('file:///site/'),
			base,
		} as AstroConfig,
		updateConfig,
		addIntegration,
		addRouteMiddleware,
		logger: logger as StarlightSetup['logger'],
	};
	setup(context as StarlightSetup);
	expect(addIntegration).toHaveBeenCalledOnce();
	return { updateConfig, logger, addRouteMiddleware, hooks: addIntegration.mock.calls[0][0].hooks };
}

function isVirtualModulePlugin(plugin: unknown): plugin is ReturnType<typeof createVirtualModules> {
	return (
		typeof plugin === 'object' &&
		plugin !== null &&
		'resolveId' in plugin &&
		typeof plugin.resolveId === 'function' &&
		'load' in plugin &&
		typeof plugin.load === 'function'
	);
}

function evaluateServerModule<Exports>(
	source: string | undefined,
	imports: Record<string, unknown>,
	namedExports: readonly string[] = [],
): Exports {
	assert.isDefined(source);
	// Supply server module imports from the test and expose the generated code's exports.
	const body = source
		.replace(/^import .+;$/gm, '')
		.replace(/^export default /m, 'const defaultExport = ')
		.replace(/^export const /gm, 'const ');
	const evaluate = compileFunction(
		`${body}\nreturn { default: defaultExport, ${namedExports.join(', ')} };`,
		Object.keys(imports),
	);
	return evaluate(...Object.values(imports));
}

function setupAstro(
	options: StarlightDiffConfig,
	{ command = 'build', ...site }: Site & { command?: 'build' | 'dev' } = {},
) {
	const {
		hooks,
		updateConfig: updateStarlightConfig,
		addRouteMiddleware,
	} = setupStarlight(options, site);
	const updateConfig = vi.fn<AstroSetup['updateConfig']>();
	const injectScript = vi.fn<AstroSetup['injectScript']>();
	const injectRoute = vi.fn<AstroSetup['injectRoute']>();
	const setup = hooks['astro:config:setup'];
	assert.isDefined(setup);
	const context: Partial<AstroSetup> = { command, updateConfig, injectRoute, injectScript };
	setup(context as AstroSetup);
	const plugins: readonly unknown[] | undefined = updateConfig.mock.calls[0][0].vite?.plugins;
	const plugin = plugins?.find(isVirtualModulePlugin);
	assert.isDefined(plugin);

	const moduleSource = (id: string) => {
		const resolved = plugin.resolveId(id);
		if (resolved === undefined) return;
		expect(resolved).toBe(`\0${id}`);
		return plugin.load(resolved);
	};

	async function finishConfig(config = finalConfig) {
		await hooks['astro:config:done']?.({ config } as AstroHook<'astro:config:done'>);
	}

	return {
		updateStarlightConfig,
		addRouteMiddleware,
		injectRoute,
		injectScript,
		finishConfig,
		moduleSource,
		browserConfig(): unknown {
			const source = moduleSource(configId);
			assert.isDefined(source);
			return JSON.parse(source.slice('export default '.length, -1));
		},
		async build(config = finalConfig) {
			await finishConfig(config);
			await hooks['astro:build:start']?.({} as AstroHook<'astro:build:start'>);
		},
	};
}

beforeEach(() => {
	prepare.mockReset();
});

describe('source position registration', () => {
	it('prepends source positions to existing Sätteri plugins when comparison is enabled', () => {
		const existing = { name: 'existing' };
		const hastPlugins = [existing];
		setupStarlight(
			{ baseBranch: 'baseline' },
			{ processor: { name: 'satteri', options: { hastPlugins } } },
		);
		expect(hastPlugins).toEqual([expect.any(Function), existing]);
	});

	it.each([
		{ name: 'unified', options: { hastPlugins: [] } },
		{ name: 'satteri', options: {} },
		{ name: 'satteri', options: { hastPlugins: 'unsupported' } },
	])('leaves unsupported processor settings unchanged ($name, $options)', (processor) => {
		const original = structuredClone(processor);
		setupStarlight({ baseBranch: 'baseline' }, { processor });
		expect(processor).toEqual(original);
	});
});

describe('plugin configuration', () => {
	it.each([
		{ label: 'true', options: { baseBranch: 'baseline', defaultVisible: true }, expected: true },
		{ label: 'false', options: { baseBranch: 'baseline', defaultVisible: false }, expected: false },
		{ label: 'omitted', options: { baseBranch: 'baseline' }, expected: true },
	])('normalizes defaultVisible=$label into browser config', ({ options, expected }) => {
		const astro = setupAstro(options);
		expect(astro.browserConfig()).toEqual({
			storageKey: 'starlight-diff:/docs/:body-visible',
			comparisonEnabled: true,
			defaultVisible: expected,
		});
	});

	it('passes a single docsPattern string to the comparison as a one-element array', async () => {
		prepare.mockResolvedValueOnce({ documents: [], documentChangeStatuses: [] });
		const astro = setupAstro({ baseBranch: 'baseline', docsPattern: 'guides/**/*.md' });

		await astro.build();

		expect(prepare).toHaveBeenCalledExactlyOnceWith(finalConfig, 'baseline', {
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

	it('logs when initialized by Starlight', () => {
		const { logger } = setupStarlight({});
		expect(logger.info).toHaveBeenCalledWith('Plugin loaded.');
	});

	it('provides only the disabled configuration when no base branch is set', async () => {
		const hastPlugins: unknown[] = [];
		const astro = setupAstro(
			{},
			{
				processor: { name: 'satteri', options: { hastPlugins } },
				components: { Header: '/site/Header.astro', ThemeSelect: '/site/ThemeSelect.astro' },
			},
		);
		await astro.build();

		expect(astro.browserConfig()).toEqual({ comparisonEnabled: false });
		expect(hastPlugins).toEqual([]);
		expect(prepare).not.toHaveBeenCalled();
		expect(astro.injectScript).not.toHaveBeenCalled();
		expect(astro.injectRoute).not.toHaveBeenCalled();
		expect(astro.updateStarlightConfig).not.toHaveBeenCalled();
		expect(astro.addRouteMiddleware).not.toHaveBeenCalled();
		for (const id of [
			originalComponentsId,
			clientId,
			markdownId,
			routingId,
			documentsId,
			readerId,
		]) {
			expect(astro.moduleSource(id), id).toBeUndefined();
		}
	});
});

describe('deleted page routes', () => {
	it.each([
		{ command: 'build', prerender: true },
		{ command: 'dev', prerender: false },
	] as const)('registers deleted routes in $command', ({ command, prerender }) => {
		const astro = setupAstro({ baseBranch: 'baseline' }, { command });
		expect(astro.injectRoute).toHaveBeenCalledExactlyOnceWith({
			pattern: '/[...locale]/diff/deleted/[id]',
			entrypoint: new URL(
				'./features/deleted-pages/internal/presentation/DeletedPage.astro',
				import.meta.url,
			),
			prerender,
		});
	});

	it.each(['build', 'dev'] as const)(
		'omits deleted routes without middleware support in %s',
		(command) => {
			const astro = setupAstro({ baseBranch: 'baseline' }, { command, hasRouteMiddleware: false });
			expect(astro.injectRoute).not.toHaveBeenCalled();
		},
	);
});

describe('Starlight components and display scripts', () => {
	it('wraps Header and ThemeSelect while preserving the original component overrides', () => {
		const astro = setupAstro(
			{ baseBranch: 'baseline' },
			{
				components: {
					Footer: '/site/Footer.astro',
					PageTitle: '/site/PageTitle.astro',
					Header: './Header.astro',
					ThemeSelect: './ThemeSelect.astro',
				},
			},
		);
		const { components } = astro.updateStarlightConfig.mock.calls[0][0];
		assert.isDefined(components);
		expect(components.Footer).toBe('/site/Footer.astro');
		expect(components.PageTitle).toBe('/site/PageTitle.astro');
		expect(components.Header).toMatch(
			/\/features\/display-mode\/internal\/presentation\/Header\.astro$/,
		);
		expect(components.ThemeSelect).toMatch(
			/\/features\/display-mode\/internal\/presentation\/ThemeSelect\.astro$/,
		);
		expect(components.MarkdownContent).toBe(
			fileURLToPath(
				new URL(
					'./features/body-diff/internal/presentation/MarkdownContent.astro',
					import.meta.url,
				),
			),
		);
		expect(astro.addRouteMiddleware).toHaveBeenCalledOnce();
		const componentsSource = astro.moduleSource(originalComponentsId);
		expect(componentsSource).toContain('export { default as Header } from "/site/Header.astro"');
		expect(componentsSource).toContain(
			'export { default as ThemeSelect } from "/site/ThemeSelect.astro"',
		);
	});

	it('initializes the root storage key before loading the client', () => {
		const astro = setupAstro({ baseBranch: 'baseline' }, { base: '/' });
		expect(astro.injectScript).toHaveBeenCalledTimes(2);
		expect(astro.injectScript).toHaveBeenNthCalledWith(
			1,
			'head-inline',
			expect.stringContaining('dataset.starlightDiff'),
		);
		expect(astro.injectScript).toHaveBeenCalledWith(
			'head-inline',
			expect.stringContaining('"storageKey":"starlight-diff:/:body-visible"'),
		);
		expect(astro.injectScript).toHaveBeenNthCalledWith(
			2,
			'page',
			expect.stringContaining('virtual:starlight-diff/client'),
		);
	});

	it('generates client code that initializes the toggle controller with virtual config', () => {
		const astro = setupAstro({ baseBranch: 'baseline' });
		const controller = fileURLToPath(
			new URL('./features/display-mode/api/index.ts', import.meta.url),
		);
		const client = astro.moduleSource(clientId);

		expect(client).toContain(
			`import { initializeToggleController } from ${JSON.stringify(controller)};`,
		);
		expect(client).toContain(`import config from "${configId}";`);
		expect(client).toContain('initializeToggleController(config);');
	});

	it('re-exports the original Markdown renderer resolved relative to the site root', () => {
		const astro = setupAstro(
			{ baseBranch: 'baseline' },
			{
				components: { MarkdownContent: './src/MarkdownContent.astro' },
			},
		);
		const renderer = fileURLToPath(new URL('file:///site/src/MarkdownContent.astro'));

		expect(astro.moduleSource(markdownId)).toBe(
			`export { default } from ${JSON.stringify(renderer)};`,
		);
	});
});

describe('comparison modules', () => {
	it('publishes deleted sources in the shared comparison', async () => {
		const englishMarkdown = 'English guide\n';
		const japaneseMarkdown = '---\nslug: "ja/archived-guide"\n---\n日本語のガイド\n';
		prepare.mockResolvedValueOnce({
			documents: [
				new Document('custom/content/docs/root/guide.md', [
					{ type: ChangeType.Deleted, before: englishMarkdown },
				]),
				new Document('custom/content/docs/ja/guide.md', [
					{ type: ChangeType.Deleted, before: japaneseMarkdown },
				]),
			],
			documentChangeStatuses: [
				{ path: 'custom/content/docs/root/guide.md', changeType: 'deleted' },
				{ path: 'custom/content/docs/ja/guide.md', changeType: 'deleted' },
			],
		});
		const astro = setupAstro({ baseBranch: 'baseline' });
		await astro.build();

		const moduleSource = astro.moduleSource(documentsId);
		assert.isDefined(moduleSource);
		const serialized = moduleSource.match(/^const changes = (.*);$/m);
		assert.isNotNull(serialized);
		expect(JSON.parse(serialized[1])).toEqual({
			documents: [
				{
					path: 'custom/content/docs/root/guide.md',
					documentChanges: [{ type: 'deleted', before: englishMarkdown }],
				},
				{
					path: 'custom/content/docs/ja/guide.md',
					documentChanges: [{ type: 'deleted', before: japaneseMarkdown }],
				},
			],
			documentChangeStatuses: [
				{ path: 'custom/content/docs/root/guide.md', changeType: 'deleted' },
				{ path: 'custom/content/docs/ja/guide.md', changeType: 'deleted' },
			],
		});
	});

	it.each([
		{ format: 'file', fileOutput: true },
		{ format: 'directory', fileOutput: false },
		{ format: 'preserve', fileOutput: false },
	] as const)(
		'exports fileOutput=$fileOutput for the final $format build format',
		async ({ format, fileOutput }) => {
			prepare.mockResolvedValue({ documents: [], documentChangeStatuses: [] });
			const astro = setupAstro({ baseBranch: 'baseline' });
			await astro.build({ ...finalConfig, build: { ...finalConfig.build, format } });

			expect(astro.moduleSource(routingId)).toContain(`export const fileOutput = ${fileOutput};`);
		},
	);

	it('isolates the build results of two sites', async () => {
		const changed = {
			documents: [
				new Document('a.md', [{ type: ChangeType.Added }]),
				new Document('modified.md', [
					{
						type: ChangeType.Modified,
						before: 'before',
						after: 'after',
						ranges: [
							{
								before: lineRange(2, 2),
								after: lineRange(2, 3),
							},
						],
					},
				]),
			],
			documentChangeStatuses: [
				{ path: 'a.md', changeType: 'added' as const },
				{ path: 'modified.md', changeType: 'modified' as const },
			],
		};
		const unchanged = { documents: [], documentChangeStatuses: [] };
		prepare.mockResolvedValueOnce(changed).mockResolvedValueOnce(unchanged);
		const astro = setupAstro({ baseBranch: 'baseline' });
		const otherSite = setupAstro({ baseBranch: 'other' });
		expect(prepare).not.toHaveBeenCalled();
		await astro.build();
		await otherSite.build();
		expect(prepare).toHaveBeenCalledTimes(2);
		expect(prepare).toHaveBeenNthCalledWith(1, finalConfig, 'baseline', {});
		expect(prepare).toHaveBeenNthCalledWith(2, finalConfig, 'other', {});
		const changedSource = astro.moduleSource(documentsId);
		const unchangedSource = otherSite.moduleSource(documentsId);
		expect(changedSource).toContain(`const changes = ${JSON.stringify(changed)};`);
		expect(unchangedSource).toContain(`const changes = ${JSON.stringify(unchanged)};`);

		const changedModule = evaluateServerModule<DocumentsModule>(changedSource, { restoreDocument });
		const unchangedModule = evaluateServerModule<DocumentsModule>(unchangedSource, {
			restoreDocument,
		});
		const changedResult = await changedModule.default({});
		const unchangedResult = await unchangedModule.default({});
		expect(changedResult.documents.map((document) => document.getChangeType())).toEqual([
			'added',
			'modified',
		]);
		const modified = modifiedChange(changedResult.documents[1]);
		expect(modified.ranges[0].before).toBeInstanceOf(LineRange);
		expect(modified.ranges[0].after).toBeInstanceOf(LineRange);
		expect(modified.ranges[0].before.isEmpty()).toBe(true);
		expect(modified.ranges[0].after.overlaps(lineRange(2, 3))).toBe(true);
		expect(unchangedResult.documents).toEqual([]);
	});

	it('shares the development reader between sidebar and body for each request', async () => {
		const document = new Document('a.md', [{ type: ChangeType.Added }]);
		prepare
			.mockResolvedValueOnce({
				documents: [document],
				documentChangeStatuses: [{ path: 'a.md', changeType: 'added' }],
			})
			.mockResolvedValueOnce({ documents: [], documentChangeStatuses: [] });
		const dev = setupAstro({ baseBranch: 'baseline' }, { command: 'dev' });
		await dev.finishConfig();
		const { default: comparison } = evaluateServerModule<DocumentsModule>(
			dev.moduleSource(documentsId),
			{ compareDocuments, perRequest },
		);
		const createReader = vi.fn((...args: Parameters<typeof createDocumentReader>) => {
			const reader = createDocumentReader(...args);
			return { ...reader, documentFor: vi.fn(reader.documentFor) };
		});
		const routing = {
			sourcePathToDocsRelative: (path: string) => path,
			defaultEntryId: (path: string) => path,
			routeHref: (id: string) => `/${id}/`,
			slugToLocaleData: () => ({}),
		} satisfies Parameters<typeof createDocumentReader>[1];
		const { default: readSidebar, getDocument } = evaluateServerModule<
			Pick<typeof import('virtual:starlight-diff/document-reader'), 'default' | 'getDocument'>
		>(
			dev.moduleSource(readerId),
			{ createDocumentReader: createReader, perRequest, routing, comparison },
			['getDocument'],
		);

		const locals = {};
		const [sidebar, bodyDocument] = await Promise.all([
			readSidebar(locals),
			getDocument('a.md', locals),
		]);
		expect(sidebar.changeFor('a.md')).toBe('added');
		expect(bodyDocument).toBe(document);
		expect(prepare).toHaveBeenCalledTimes(1);
		expect(createReader).toHaveBeenCalledTimes(1);
		expect(createReader.mock.results[0].value.documentFor).toHaveBeenCalledExactlyOnceWith('a.md');

		const nextLocals = {};
		const [nextSidebar, nextBodyDocument] = await Promise.all([
			readSidebar(nextLocals),
			getDocument('a.md', nextLocals),
		]);
		expect(nextSidebar.changeFor('a.md')).toBeUndefined();
		expect(nextBodyDocument).toBeUndefined();
		expect(prepare).toHaveBeenCalledTimes(2);
		expect(createReader).toHaveBeenCalledTimes(2);
		expect(createReader.mock.results[1].value.documentFor).toHaveBeenCalledExactlyOnceWith('a.md');
	});

	it('escapes unsafe development comparison values before generating JavaScript', async () => {
		const payload = `</script>\u2028\u2029`;
		const dev = setupAstro(
			{ baseBranch: payload, docsDir: payload, docsPattern: payload },
			{ command: 'dev' },
		);
		await dev.finishConfig();
		const source = dev.moduleSource(documentsId);
		assert.isDefined(source);
		expect(source).toContain('\\u003C/script\\u003E\\u2028\\u2029');
		expect(source).not.toContain('<');
	});

	it('passes the same document selection to build and development comparisons', async () => {
		const selection = { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**/*.md'] };
		const options = { baseBranch: 'baseline', ...selection };
		const build = setupAstro(options);
		prepare.mockResolvedValueOnce({ documents: [], documentChangeStatuses: [] });
		await build.build();
		const dev = setupAstro(options, { command: 'dev' });
		await dev.finishConfig();
		expect(dev.moduleSource(documentsId)).toContain(JSON.stringify(selection));
		expect(prepare).toHaveBeenCalledExactlyOnceWith(finalConfig, 'baseline', selection);
	});

	it.each(['build', 'dev'] as const)(
		'references the shared comparison in the %s document reader module',
		(command) => {
			const astro = setupAstro({ baseBranch: 'baseline' }, { command });
			expect(astro.moduleSource(readerId)).toContain(documentsId);
		},
	);
});

describe('diff build outcomes', () => {
	it.each(['', '  '])(
		'rejects the blank base branch %j before invoking Git',
		async (baseBranch) => {
			const actual = await vi.importActual<typeof import('./features/comparison/api')>(
				'./features/comparison/api',
			);
			prepare.mockImplementationOnce(actual.compareDocuments);
			await expect(setupAstro({ baseBranch }).build()).rejects.toThrow(
				/baseBranch.*non-empty local branch name/,
			);
			expect(prepare).toHaveBeenCalledExactlyOnceWith(finalConfig, baseBranch, {});
		},
	);

	it('propagates comparison failures', async () => {
		const failure = new Error('comparison failed');
		prepare.mockRejectedValueOnce(failure);
		await expect(setupAstro({ baseBranch: 'baseline' }).build()).rejects.toBe(failure);
	});

	it('publishes an empty mapping after a successful empty comparison', async () => {
		prepare.mockResolvedValueOnce({ documents: [], documentChangeStatuses: [] });
		const astro = setupAstro({ baseBranch: 'baseline' });
		await astro.build();
		expect(astro.moduleSource(documentsId)).toContain('"documents":[]');
	});
});
