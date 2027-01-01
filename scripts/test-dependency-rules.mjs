import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';

function migrateMarkup(source) {
	const pending = source.match(/const pendingFeatures\s*=\s*\[([^\]]*)\];/);
	assert.ok(pending, 'pendingFeatures array must exist');
	const migrated = pending[0].replace(/'markup'\s*,?/, '');
	return source.replace(pending[0], migrated);
}

const sourceConfig = readFileSync('.dependency-cruiser.cjs', 'utf8');
const config = migrateMarkup(sourceConfig);
const cli = resolve('node_modules/.bin/depcruise');

function cruise(files) {
	const dir = mkdtempSync(join(tmpdir(), 'starlight-boundaries-'));
	try {
		writeFileSync(join(dir, 'config.cjs'), config);
		for (const [name, content] of Object.entries(files)) {
			const target = join(dir, 'packages/starlight-diff/src', name);
			mkdirSync(dirname(target), { recursive: true });
			writeFileSync(target, content);
		}
		return spawnSync(
			cli,
			['--config', 'config.cjs', 'packages/starlight-diff/src', '--output-type', 'err'],
			{ cwd: dir, encoding: 'utf8' },
		);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

test('migrating markup preserves the features array whether markup is pending or already migrated', () => {
	const features = "const features = ['markup', 'sidebar'];";
	const pending = `const pendingFeatures = ['markup', 'sidebar'];\n${features}`;
	const migrated = `const pendingFeatures = ['sidebar'];\n${features}`;
	assert.equal(migrateMarkup(pending), `const pendingFeatures = [ 'sidebar'];\n${features}`);
	assert.equal(migrateMarkup(migrated), migrated);
});

const files = {
	'markup/api/index.ts':
		"export { value } from '../internal/domain/thing'; export type { Thing } from '../internal/domain/thing';",
	'markup/internal/domain/thing.ts':
		'export const value = 1; export interface Thing { value: string }',
	'markup/other.ts': 'export const value = 1; export interface Thing { value: string }',
};

function expectAllowed(fixture) {
	const result = cruise(fixture);
	assert.equal(result.status, 0, result.stderr + result.stdout);
}

function expectForbidden(fixture, rule) {
	const result = cruise(fixture);
	assert.notEqual(result.status, 0, result.stderr + result.stdout);
	assert.match(result.stderr + result.stdout, new RegExp(rule));
}

for (const [name, good, bad] of [
	[
		'value import',
		"import { value } from '../markup/api'; export { value };",
		"import { value } from '../markup/other'; export { value };",
	],
	[
		'type import',
		"import type { Thing } from '../markup/api'; export type T = Thing;",
		"import type { Thing } from '../markup/other'; export type T = Thing;",
	],
	[
		're-export',
		"export { value } from '../markup/api';",
		"export { value } from '../markup/other';",
	],
	[
		'static dynamic import',
		"export const load = () => import('../markup/api');",
		"export const load = () => import('../markup/other');",
	],
]) {
	test(`${name} uses the migrated feature public entry`, () => {
		expectAllowed({ ...files, 'body-diff/use.ts': good });
		expectForbidden({ ...files, 'body-diff/use.ts': bad }, 'public-entry-markup');
	});
}

test('another feature cannot import markup internals', () => {
	expectForbidden(
		{
			...files,
			'body-diff/use.ts': "export type { Thing } from '../markup/internal/domain/thing';",
		},
		'feature-internals-are-private',
	);
});

test('document is a feature with a public API and no feature dependencies', () => {
	expectAllowed({
		'document/api/index.ts': "export { value } from '../internal/domain/thing';",
		'document/internal/domain/thing.ts': 'export const value = 1;',
		'body-diff/use.ts': "import { value } from '../document/api'; export { value };",
	});
	expectForbidden(
		{
			'document/api/index.ts': "export { value } from '../internal/domain/thing';",
			'document/internal/domain/thing.ts': 'export const value = 1;',
			'body-diff/use.ts': "import { value } from '../document/internal/domain/thing';",
		},
		'feature-internals-are-private',
	);
	expectForbidden(
		{
			'document/internal/domain/use.ts': "import '../../../comparison/api';",
			'comparison/api/index.ts': 'export const value = 1;',
		},
		'feature-dependencies-document',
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
	test(`${from} cannot depend on ${to}`, () => {
		expectForbidden(
			{
				[`markup/internal/${from}/use.ts`]: `import '../${to}/target';`,
				[`markup/internal/${to}/target.ts`]: 'export const value = 1;',
			},
			rule,
		);
	});
}

test('application, presentation and infrastructure may depend on domain', () => {
	expectAllowed({
		'markup/internal/domain/target.ts': 'export const value = 1;',
		'markup/internal/application/use.ts': "import '../domain/target';",
		'markup/internal/presentation/use.ts': "import '../domain/target';",
		'markup/internal/infrastructure/use.ts': "import '../domain/target';",
	});
});

test('rejects type-only feature cycles even without a module cycle', () => {
	expectForbidden(
		{
			'markup/a.ts': "import type { B } from '../body-diff/b'; export type A = B;",
			'markup/c.ts': 'export type C = string;',
			'body-diff/b.ts': 'export type B = string;',
			'body-diff/d.ts': "import type { C } from '../markup/c'; export type D = C;",
		},
		'no-feature-cycles',
	);
});

test('accepts a one-way feature dependency', () => {
	expectAllowed({
		'markup/api/index.ts': 'export type C = string;',
		'body-diff/b.ts': "import type { C } from '../markup/api'; export type B = C;",
	});
});

test('rejects module cycles', () => {
	expectForbidden(
		{ 'sidebar/a.ts': "import './b';", 'sidebar/b.ts': "import './a';" },
		'no-module-cycles',
	);
});

test('accepts an acyclic module dependency', () => {
	expectAllowed({ 'sidebar/a.ts': "import './b';", 'sidebar/b.ts': 'export const value = 1;' });
});

test('markup may depend on its own modules but not another feature', () => {
	expectAllowed({
		'markup/use.ts': "import './local';",
		'markup/local.ts': 'export const value = 1;',
	});
	expectForbidden(
		{
			'markup/use.ts': "import '../comparison/api';",
			'comparison/api/index.ts': 'export const value = 1;',
		},
		'feature-dependencies-markup',
	);
});

test('integration may depend on features but features cannot depend on integration', () => {
	expectAllowed({
		'integration/use.ts': "import '../markup/api';",
		'markup/api/index.ts': 'export const value = 1;',
	});
	expectForbidden(
		{
			'markup/use.ts': "import '../integration/target';",
			'integration/target.ts': 'export const value = 1;',
		},
		'features-not-integration',
	);
});
