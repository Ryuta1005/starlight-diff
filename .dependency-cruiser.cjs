const { readdirSync } = require('node:fs');
const { join } = require('node:path');

const sourceRoot = 'packages/starlight-diff/src';

// Changes to this contract must agree with the architecture dependency table.
const allowedDependencies = {
	'index.ts': ['integration/astro'],
	'domain/document': [],
	'features/bodyDiff': ['features/comparison', 'domain/document', 'shared/markup'],
	'features/comparison': ['domain/document'],
	'features/deletedPages': ['domain/document', 'shared/markup'],
	'features/displayMode': [],
	'features/sidebar': ['features/comparison'],
	'shared/markup': [],
	'integration/astro': [
		'domain/document',
		'features/bodyDiff',
		'features/comparison',
		'features/deletedPages',
		'features/displayMode',
		'features/sidebar',
	],
};

const entrypoint = 'index.ts';
const moduleRoots = Object.keys(allowedDependencies).filter((root) => root !== entrypoint);
const layeredRoots = moduleRoots.filter((root) => !root.startsWith('integration/'));
const layers = ['domain/', 'application/', 'infrastructure/', 'presentation/'];

function validateDependencyContract() {
	const active = new Set();
	const checked = new Set();

	function visit(root) {
		if (active.has(root)) {
			throw new Error(`Circular module dependency: ${[...active, root].join(' -> ')}`);
		}
		if (checked.has(root)) return;
		if (!Object.hasOwn(allowedDependencies, root)) {
			throw new Error(`Unknown module: ${root}`);
		}

		active.add(root);
		for (const target of allowedDependencies[root]) visit(target);
		active.delete(root);
		checked.add(root);
	}

	for (const root of Object.keys(allowedDependencies)) visit(root);
}

function validateEntries(directory, allowedEntries, options = {}) {
	const path = join(sourceRoot, directory);
	const entries = readdirSync(join(__dirname, path), { withFileTypes: true });

	for (const entry of entries) {
		const name = entry.isDirectory() ? `${entry.name}/` : entry.name;
		if (entry.isDirectory() && allowedEntries.includes(name)) continue;
		if (
			entry.isFile() &&
			(allowedEntries.includes(name) || (options.allowDeclarations && name.endsWith('.d.ts')))
		) {
			continue;
		}
		throw new Error(`Invalid module layout: ${path}/${entry.name}`);
	}
	if (
		options.requireEntrypoint &&
		!entries.some((entry) => entry.name === entrypoint && entry.isFile())
	) {
		throw new Error(`Invalid module layout: missing ${path}/${entrypoint}`);
	}
}

function validateSourceNaming(directory = '') {
	const path = join(sourceRoot, directory);
	for (const entry of readdirSync(join(__dirname, path), { withFileTypes: true })) {
		const entryPath = directory ? `${directory}/${entry.name}` : entry.name;
		if (entry.isDirectory()) {
			if (!/^[a-z][A-Za-z0-9]*$/.test(entry.name)) {
				throw new Error(`Invalid source naming: directory ${path}/${entry.name}`);
			}
			validateSourceNaming(entryPath);
			continue;
		}

		const isAstroComponent = /^([A-Z][A-Za-z0-9]*)\.astro$/.test(entry.name);
		const isLowerCamelFile = /^[a-z][A-Za-z0-9]*(?:\.test)?\.(?:ts|css|svg)$/.test(entry.name);
		const isDeclaration = /^[a-z][A-Za-z0-9]*\.d\.ts$/.test(entry.name);
		if (!isAstroComponent && !isLowerCamelFile && !isDeclaration) {
			throw new Error(`Invalid source naming: file ${path}/${entry.name}`);
		}
	}
}

function validateModuleLayout() {
	validateSourceNaming();
	const categories = Object.groupBy(moduleRoots, (root) => root.split('/')[0]);
	const categoryDirectories = Object.keys(categories).map((category) => `${category}/`);
	validateEntries('', [entrypoint, 'index.test.ts', ...categoryDirectories], {
		requireEntrypoint: true,
	});

	for (const [category, roots] of Object.entries(categories)) {
		validateEntries(
			category,
			roots.map((root) => `${root.slice(category.length + 1)}/`),
		);
	}

	for (const root of layeredRoots) {
		validateEntries(root, ['api/', 'internal/']);
		validateEntries(`${root}/api`, [entrypoint], {
			allowDeclarations: true,
			requireEntrypoint: true,
		});
		validateEntries(`${root}/internal`, layers);
	}
}

function modulePath(root) {
	return root === entrypoint ? `^${sourceRoot}/index\\.ts$` : `^${sourceRoot}/${root}/`;
}

// An acyclic contract guarantees that any subset of its allowed edges is acyclic.
validateDependencyContract();
// Check physical placement even for files that do not appear in the import graph.
validateModuleLayout();

const layeredPath = `^${sourceRoot}/(${layeredRoots.join('|')})/internal/`;

module.exports = {
	forbidden: [
		...Object.entries(allowedDependencies).map(([root, targets]) => ({
			name: `module-dependencies-${root.replaceAll('/', '-').replace(/\.ts$/, '')}`,
			severity: 'error',
			from: { path: modulePath(root) },
			to: {
				path: `^${sourceRoot}/`,
				pathNot: [modulePath(root), ...targets.map(modulePath)],
			},
		})),
		...layeredRoots.map((root) => ({
			name: `public-entry-${root.replaceAll('/', '-')}`,
			severity: 'error',
			from: { pathNot: modulePath(root) },
			to: { path: modulePath(root), pathNot: `${modulePath(root)}api/index\\.ts$` },
		})),
		{
			name: 'internal-not-api',
			severity: 'error',
			from: { path: layeredPath },
			// $1 is the module root captured in the source path.
			to: { path: `^${sourceRoot}/$1/api/` },
		},
		{
			name: 'integration-public-entry',
			severity: 'error',
			from: { pathNot: modulePath('integration/astro') },
			to: {
				path: modulePath('integration/astro'),
				pathNot: `${modulePath('integration/astro')}plugin\\.ts$`,
			},
		},
		{
			name: 'integration-runtime-not-infrastructure',
			severity: 'error',
			from: { path: `${modulePath('integration/astro')}runtime/` },
			to: { path: `${modulePath('integration/astro')}infrastructure/` },
		},
		{
			name: 'domain-no-external-dependencies',
			severity: 'error',
			from: { path: `^${sourceRoot}/domain/` },
			to: { pathNot: `^${sourceRoot}/` },
		},
		{
			name: 'no-module-cycles',
			severity: 'error',
			from: { path: `^${sourceRoot}/` },
			to: { circular: true },
		},
		...[
			['domain-depends-inward', 'domain', '(application|infrastructure|presentation)'],
			['application-depends-inward', 'application', '(infrastructure|presentation)'],
			['presentation-not-infrastructure', 'presentation', 'infrastructure'],
			['infrastructure-not-presentation', 'infrastructure', 'presentation'],
		].map(([name, from, to]) => ({
			name,
			severity: 'error',
			from: { path: `${layeredPath}${from}/` },
			to: { path: `${layeredPath}${to}/` },
		})),
	],
	options: {
		tsPreCompilationDeps: true,
		detectImportsInAmbientModules: true,
		doNotFollow: { path: 'node_modules' },
		exclude: { path: '\\.test\\.ts$' },
		enhancedResolveOptions: { extensions: ['.ts', '.js', '.astro', '.d.ts'] },
	},
};
