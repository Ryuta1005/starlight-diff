import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';

const sourceRoot = 'packages/starlight-diff/src';
const sourceConfig = readFileSync('.dependency-cruiser.cjs', 'utf8');
const cli = resolve('node_modules/.bin/depcruise');

const moduleLayers = {
	'domain/document': ['domain'],
	'features/bodyDiff': ['application', 'domain', 'presentation'],
	'features/comparison': ['application', 'domain', 'infrastructure/git'],
	'features/deletedPages': ['application', 'presentation'],
	'features/displayMode': ['application', 'presentation'],
	'features/sidebar': ['presentation'],
	'shared/markup': ['application'],
};

function writeFiles(root, files) {
	for (const [name, content] of Object.entries(files)) {
		const target = join(root, name);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, content);
	}
}

function cruise(
	files,
	{ config = sourceConfig, externalFiles = {}, missingEntry, outputType = 'err' } = {},
) {
	const dir = mkdtempSync(join(tmpdir(), 'starlight-boundaries-'));
	try {
		const sources = join(dir, sourceRoot);
		const entries = { 'index.ts': 'export {};', 'integration/astro/plugin.ts': 'export {};' };
		for (const [module, layers] of Object.entries(moduleLayers)) {
			mkdirSync(join(sources, module, 'api'), { recursive: true });
			entries[`${module}/api/index.ts`] = 'export {};';
			for (const layer of layers) {
				mkdirSync(join(sources, module, 'internal', layer), { recursive: true });
			}
		}
		if (missingEntry) delete entries[missingEntry];
		writeFiles(sources, { ...entries, ...files });
		writeFiles(dir, { ...externalFiles, 'config.cjs': config });
		const result = spawnSync(
			cli,
			['--config', 'config.cjs', sourceRoot, '--output-type', outputType],
			{
				cwd: dir,
				encoding: 'utf8',
			},
		);
		assert.ifError(result.error);
		assert.equal(result.signal, null);
		return { status: result.status, output: result.stderr + result.stdout };
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

function expectAllowed(files) {
	const { status, output } = cruise(files);
	assert.equal(status, 0, output);
}

function expectForbidden(files, reason, options) {
	const { status, output } = cruise(files, options);
	assert.notEqual(status, 0, output);
	assert.ok(output.includes(reason), output);
}

test('accepts the direct module dependencies in the architecture contract', () => {
	const files = {
		'index.ts': "export * from './integration/astro/plugin';",
		'integration/astro/plugin.ts': [
			"import '../../domain/document/api';",
			"import '../../features/bodyDiff/api';",
			"import '../../features/comparison/api';",
			"import '../../features/deletedPages/api';",
			"import '../../features/displayMode/api';",
			"import '../../features/sidebar/api';",
		].join('\n'),
		'features/bodyDiff/internal/application/use.ts': [
			"import '../../../../domain/document/api';",
			"import '../../../../shared/markup/api';",
			"import '../../../comparison/api';",
		].join('\n'),
		'features/comparison/internal/domain/use.ts': "import '../../../../domain/document/api';",
		'features/deletedPages/internal/application/use.ts': [
			"import '../../../../domain/document/api';",
			"import '../../../../shared/markup/api';",
		].join('\n'),
		'features/sidebar/internal/presentation/use.ts': "import '../../../comparison/api';",
	};
	const { status, output } = cruise(files, { outputType: 'json' });
	assert.equal(status, 0, output);
	const { modules, summary } = JSON.parse(output);
	assert.deepEqual(summary.violations, []);
	const dependencies = modules.flatMap((module) => module.dependencies);
	assert.equal(dependencies.length, 14);
	assert.deepEqual(
		dependencies.filter((edge) => edge.couldNotResolve),
		[],
	);
});

const markupSources = {
	'shared/markup/api/index.ts':
		"export { value } from '../internal/application/parse'; export type { Thing } from '../internal/application/parse';",
	'shared/markup/internal/application/parse.ts':
		'export const value = 1; export interface Thing { value: number }',
};

for (const [name, source] of [
	['value import', "import { value } from 'TARGET'; export { value };"],
	['type import', "import type { Thing } from 'TARGET'; export type T = Thing;"],
	['re-export', "export { value } from 'TARGET';"],
	['static dynamic import', "export const load = () => import('TARGET');"],
]) {
	test(`${name} must use the other module's public entry`, () => {
		const from = 'features/bodyDiff/internal/application/use.ts';
		const target = '../../../../shared/markup';
		expectAllowed({ ...markupSources, [from]: source.replace('TARGET', `${target}/api`) });
		expectForbidden(
			{
				...markupSources,
				[from]: source.replace('TARGET', `${target}/internal/application/parse`),
			},
			'public-entry-shared-markup',
		);
	});
}

test('a type declaration beside an API entry is private to its module', () => {
	expectForbidden(
		{
			'features/comparison/api/route.d.ts': 'export type Route = string;',
			'features/sidebar/internal/presentation/use.ts':
				"export type { Route } from '../../../comparison/api/route';",
		},
		'public-entry-features-comparison',
	);
});

test('an ambient module type must use the public entry of its dependency', () => {
	const ambient = (target) =>
		`declare module 'virtual:fixture/route' { export type Route = import('${target}').Thing; }`;
	const from = 'features/bodyDiff/api/route.d.ts';
	expectAllowed({
		...markupSources,
		[from]: ambient('../../../shared/markup/api'),
	});
	expectForbidden(
		{
			...markupSources,
			[from]: ambient('../../../shared/markup/internal/application/parse'),
		},
		'public-entry-shared-markup',
	);
});

for (const [from, target, rule] of [
	['index.ts', './features/bodyDiff/api', 'module-dependencies-index'],
	[
		'integration/astro/plugin.ts',
		'../../shared/markup/api',
		'module-dependencies-integration-astro',
	],
	[
		'features/comparison/internal/application/use.ts',
		'../../../../shared/markup/api',
		'module-dependencies-features-comparison',
	],
	[
		'features/deletedPages/internal/application/use.ts',
		'../../../comparison/api',
		'module-dependencies-features-deletedPages',
	],
	[
		'features/displayMode/internal/application/use.ts',
		'../../../../domain/document/api',
		'module-dependencies-features-displayMode',
	],
	[
		'features/sidebar/internal/presentation/use.ts',
		'../../../../domain/document/api',
		'module-dependencies-features-sidebar',
	],
	[
		'shared/markup/internal/application/use.ts',
		'../../../../features/comparison/api',
		'module-dependencies-shared-markup',
	],
	[
		'shared/markup/internal/application/use.ts',
		'../../../../integration/astro/plugin',
		'module-dependencies-shared-markup',
	],
	[
		'domain/document/internal/domain/use.ts',
		'../../../../features/comparison/api',
		'module-dependencies-domain-document',
	],
	[
		'features/bodyDiff/internal/application/use.ts',
		'../../../../integration/astro/plugin',
		'module-dependencies-features-bodyDiff',
	],
]) {
	test(`${from} cannot depend on ${target}`, () => {
		expectForbidden({ [from]: `import '${target}';` }, rule);
	});
}

test('an internal file cannot import a type from its own public API', () => {
	expectForbidden(
		{
			'features/comparison/api/index.ts': 'export type ComparisonOptions = { ref: string };',
			'features/comparison/internal/application/use.ts':
				"import type { ComparisonOptions } from '../../api'; export type Options = ComparisonOptions;",
		},
		'internal-not-api',
	);
});

test('the document domain cannot reference Astro types', () => {
	expectForbidden(
		{
			'domain/document/internal/domain/use.ts':
				"import type { AstroType } from 'astro'; export type T = AstroType;",
		},
		'domain-no-external-dependencies',
		{
			externalFiles: {
				'node_modules/astro/package.json': '{"name":"astro","types":"index.d.ts"}',
				'node_modules/astro/index.d.ts': 'export type AstroType = string;',
			},
		},
	);
});

test('the document domain cannot reference a Node built-in', () => {
	expectForbidden(
		{ 'domain/document/internal/domain/use.ts': "import 'node:fs';" },
		'domain-no-external-dependencies',
	);
});

test('the document domain cannot import external types within an ambient module', () => {
	expectForbidden(
		{
			'domain/document/api/route.d.ts':
				"declare module 'virtual:fixture/document' { import type { PathLike } from 'node:fs'; export type SourcePath = PathLike; }",
		},
		'domain-no-external-dependencies',
	);
});

test('the Astro runtime cannot depend on infrastructure directly', () => {
	expectForbidden(
		{
			'integration/astro/runtime/use.ts': "import '../infrastructure/target';",
			'integration/astro/infrastructure/target.ts': 'export const value = 1;',
		},
		'integration-runtime-not-infrastructure',
	);
});

test('the package entry cannot reference Astro integration internals', () => {
	expectForbidden(
		{
			'index.ts': "export type { Config } from './integration/astro/runtime/config';",
			'integration/astro/runtime/config.ts': 'export interface Config { value: string }',
		},
		'integration-public-entry',
	);
});

for (const [from, to, rule] of [
	['domain', 'application', 'domain-depends-inward'],
	['domain', 'infrastructure', 'domain-depends-inward'],
	['domain', 'presentation', 'domain-depends-inward'],
	['application', 'infrastructure', 'application-depends-inward'],
	['application', 'presentation', 'application-depends-inward'],
	['presentation', 'infrastructure', 'presentation-not-infrastructure'],
	['infrastructure', 'presentation', 'infrastructure-not-presentation'],
]) {
	test(`a Feature's ${from} layer cannot depend on its ${to} layer`, () => {
		expectForbidden(
			{
				[`features/comparison/internal/${from}/use.ts`]: `import '../${to}/target';`,
				[`features/comparison/internal/${to}/target.ts`]: 'export const value = 1;',
			},
			rule,
		);
	});
}

test('application, presentation and infrastructure may depend on domain', () => {
	expectAllowed({
		'features/bodyDiff/internal/domain/target.ts': 'export const value = 1;',
		'features/bodyDiff/internal/application/use.ts': "import '../domain/target';",
		'features/bodyDiff/internal/presentation/use.ts': "import '../domain/target';",
		'features/bodyDiff/internal/infrastructure/use.ts': "import '../domain/target';",
	});
});

test('rejects reciprocal module dependencies even when only public API types are imported', () => {
	const files = {
		'features/bodyDiff/api/index.ts': 'export type Body = string;',
		'features/comparison/api/index.ts': 'export type Comparison = string;',
		'features/bodyDiff/internal/domain/use.ts':
			"export type { Comparison } from '../../../comparison/api';",
	};
	expectAllowed(files);
	expectForbidden(
		{
			...files,
			'features/comparison/internal/domain/use.ts':
				"export type { Body } from '../../../bodyDiff/api';",
		},
		'module-dependencies-features-comparison',
	);
});

for (const [name, additionalTarget, reason] of [
	['a cycle', 'features/bodyDiff', 'Circular module dependency:'],
	['an unknown module', 'features/unregistered', 'Unknown module:'],
]) {
	test(`rejects a module dependency contract with ${name} even without imports`, () => {
		const comparison = "\t'features/comparison': ['domain/document'],";
		assert.equal(sourceConfig.split(comparison).length, 2);
		const config = sourceConfig.replace(
			comparison,
			`\t'features/comparison': ['domain/document', '${additionalTarget}'],`,
		);
		expectForbidden({}, reason, { config });
	});
}

test('rejects a file dependency cycle inside a single layer', () => {
	expectForbidden(
		{
			'features/sidebar/internal/presentation/a.ts': "import './b';",
			'features/sidebar/internal/presentation/b.ts': "import './a';",
		},
		'no-module-cycles',
	);
});

test('accepts a presentation-only Feature with an acyclic file dependency', () => {
	expectAllowed({
		'features/sidebar/internal/presentation/view.ts': "import './target';",
		'features/sidebar/internal/presentation/target.ts': 'export const value = 1;',
	});
});

test('requires a public API entry even if nothing imports it', () => {
	const missingEntry = 'features/sidebar/api/index.ts';
	expectForbidden({}, `Invalid module layout: missing ${sourceRoot}/${missingEntry}`, {
		missingEntry,
	});
});

for (const name of [
	'other/use.ts',
	'features/helper.ts',
	'features/bodyDif/internal/application/helper.ts',
	'features/bodyDiff/helper.ts',
	'features/bodyDiff/internal/Orphan.astro',
	'features/bodyDiff/internal/views/Page.astro',
	'features/bodyDiff/api/helper.ts',
	'domain/document/internal/helper.ts',
	'shared/markup/internal/style.css',
]) {
	test(`rejects a file placed outside a registered layer or API boundary: ${name}`, () => {
		expectForbidden({ [name]: '' }, 'Invalid module layout:');
	});
}

test('accepts lowerCamelCase directories and implementation filenames', () => {
	expectAllowed({
		'features/bodyDiff/internal/application/prepareDocuments.ts': 'export const value = 1;',
		'features/bodyDiff/internal/application/prepareDocuments.test.ts': 'export {};',
		'features/bodyDiff/internal/presentation/bodyDiff.css': '',
		'features/bodyDiff/internal/presentation/MarkdownContent.astro': '',
		'integration/astro/infrastructure/virtualModules/virtual.d.ts': '',
	});
});

for (const name of [
	'features/body-diff/internal/application/use.ts',
	'features/bodyDiff/internal/application/prepare-documents.ts',
	'features/bodyDiff/internal/application/prepare-documents.test.ts',
	'features/bodyDiff/internal/presentation/markdownContent.astro',
	'features/bodyDiff/internal/presentation/BodyDiff.css',
	'integration/astro/infrastructure/virtual-modules/virtual.d.ts',
]) {
	test(`rejects a source path that violates the naming convention: ${name}`, () => {
		expectForbidden({ [name]: '' }, 'Invalid source naming:');
	});
}
