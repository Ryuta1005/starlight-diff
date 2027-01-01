// Remove the corresponding entry when a feature has been migrated.
const pendingFeatures = [];
const features = [
	'body-diff',
	'comparison',
	'deleted-pages',
	'display-mode',
	'document',
	'markup',
	'sidebar',
];
const featureRoot =
	'^packages/starlight-diff/src/(body-diff|comparison|deleted-pages|display-mode|document|markup|sidebar)';
const allowedFeatureDependencies = {
	'body-diff': ['comparison', 'document', 'markup'],
	comparison: ['document', 'markup'],
	'deleted-pages': ['comparison', 'document', 'markup'],
	'display-mode': [],
	document: [],
	markup: [],
	sidebar: ['comparison', 'document'],
};

module.exports = {
	forbidden: [
		{
			name: 'integration-runtime-not-infrastructure',
			severity: 'error',
			from: { path: '^packages/starlight-diff/src/integration/astro/runtime/' },
			to: { path: '^packages/starlight-diff/src/integration/astro/infrastructure/' },
		},
		...Object.entries(allowedFeatureDependencies).map(([name, allowed]) => ({
			name: `feature-dependencies-${name}`,
			severity: 'error',
			from: { path: `^packages/starlight-diff/src/${name}/` },
			to: {
				path: `^packages/starlight-diff/src/(${features.filter((feature) => feature !== name && !allowed.includes(feature)).join('|')})/`,
			},
		})),
		{
			name: 'features-not-integration',
			severity: 'error',
			from: { path: `${featureRoot}/` },
			to: { path: '^packages/starlight-diff/src/integration/' },
		},
		...features
			.filter((name) => !pendingFeatures.includes(name))
			.map((name) => ({
				name: `public-entry-${name}`,
				severity: 'error',
				from: { pathNot: `^packages/starlight-diff/src/${name}/` },
				to: {
					path: `^packages/starlight-diff/src/${name}/`,
					pathNot: `^packages/starlight-diff/src/${name}/api/index\\.ts$`,
				},
			})),
		{
			name: 'no-module-cycles',
			severity: 'error',
			from: {
				path: '^packages/starlight-diff/src/',
				pathNot: [
					'\\.test\\.ts$',
					...(pendingFeatures.includes('comparison')
						? ['^packages/starlight-diff/src/comparison/(document-source-path|prepare-diffs)\\.ts$']
						: []),
				],
			},
			to: { circular: true },
		},
		{
			name: 'no-feature-cycles',
			severity: 'error',
			scope: 'folder',
			from: { path: `${featureRoot}$` },
			to: { circular: true },
		},
		{
			name: 'feature-internals-are-private',
			severity: 'error',
			from: { path: '^packages/starlight-diff/src/(?:([^/]+)/|index\\.ts)' },
			to: {
				path: '^packages/starlight-diff/src/(?!$1/)(?:body-diff|comparison|deleted-pages|display-mode|document|markup|sidebar)/internal/',
			},
		},
		{
			name: 'domain-depends-inward',
			severity: 'error',
			from: { path: `${featureRoot}/internal/domain/` },
			to: { path: `${featureRoot}/internal/(application|infrastructure|presentation)/` },
		},
		{
			name: 'application-depends-inward',
			severity: 'error',
			from: { path: `${featureRoot}/internal/application/` },
			to: { path: `${featureRoot}/internal/(infrastructure|presentation)/` },
		},
		{
			name: 'presentation-not-infrastructure',
			severity: 'error',
			from: { path: `${featureRoot}/internal/presentation/` },
			to: { path: `${featureRoot}/internal/infrastructure/` },
		},
		{
			name: 'infrastructure-not-presentation',
			severity: 'error',
			from: { path: `${featureRoot}/internal/infrastructure/` },
			to: { path: `${featureRoot}/internal/presentation/` },
		},
	],
	options: {
		tsPreCompilationDeps: true,
		doNotFollow: { path: 'node_modules' },
		exclude: { path: '\\.test\\.ts$' },
		enhancedResolveOptions: { extensions: ['.ts', '.js', '.astro', '.d.ts'] },
	},
};
