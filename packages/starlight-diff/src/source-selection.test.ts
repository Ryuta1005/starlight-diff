import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { globSync } from 'tinyglobby';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { selectSourcePaths } from './source-selection.js';

const paths = [
	'guide.md',
	'nested/guide.mdx',
	'.draft.md',
	'_draft.md',
	'_internal/guide.md',
	'.internal/guide.md',
	'viewer/guide.md',
	'guide.MD',
	'notes.txt',
];

let directory: string;

beforeEach(async () => {
	directory = await mkdtemp(join(tmpdir(), 'starlight-diff-selection-'));
});

afterEach(async () => {
	await rm(directory, { recursive: true, force: true });
});

it.each([
	{
		pattern: '**/[^_]*.{md,mdx}',
		expected: [
			'.draft.md',
			'_internal/guide.md',
			'guide.md',
			'nested/guide.mdx',
			'viewer/guide.md',
		],
	},
	{ pattern: ['**/*.md', '!viewer/'], expected: ['_draft.md', '_internal/guide.md', 'guide.md'] },
	{
		pattern: '**/[!_]*.md',
		expected: ['.draft.md', '_internal/guide.md', 'guide.md', 'viewer/guide.md'],
	},
	{ pattern: [], expected: [] },
	{ pattern: ['!viewer/'], expected: [] },
])(
	'selects Git paths with the same rules as initial glob loading ($pattern)',
	async ({ pattern, expected }) => {
		for (const path of paths) {
			const file = join(directory, path);
			await mkdir(dirname(file), { recursive: true });
			await writeFile(file, '');
		}
		expect(globSync(pattern, { cwd: directory, expandDirectories: false }).sort()).toEqual(
			expected,
		);
		await rm(directory, { recursive: true });
		expect(selectSourcePaths(directory, pattern, paths).sort()).toEqual(expected);
	},
);

it('limits broad patterns to Markdown and MDX candidates', () => {
	expect(selectSourcePaths(directory, '**/*', paths).sort()).toEqual([
		'_draft.md',
		'_internal/guide.md',
		'guide.md',
		'nested/guide.mdx',
		'viewer/guide.md',
	]);
});
