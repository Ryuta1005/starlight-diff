import { readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test } from '../diff-fixture.js';

test('fails the Astro build when the configured branch does not exist', {
	tag: '@005-FR-007',
}, async ({ diffFixture }) => {
	const fixture = await diffFixture(undefined, { baseBranch: 'missing-diff-base' });
	const result = await fixture.build();

	expect(result.code).not.toBe(0);
	expect(result.stdout + result.stderr).toMatch(/missing-diff-base.*resolve local branch/);
});

test('fails the Astro build when defaultVisible is not a boolean', {
	tag: '@004-FR-003',
}, async ({ diffFixture }) => {
	const fixture = await diffFixture(undefined, { defaultVisible: 'yes' });
	const result = await fixture.build();

	expect(result.code).not.toBe(0);
	expect(result.stdout + result.stderr).toMatch(/defaultVisible.*boolean/);
});

const invalidSettings = [
	{
		settings: 'docsDir: undefined',
		message: /docsDir removed.*source\.base.*#migrate-from-docsdir-and-docspattern/,
		tag: '@004-FR-005',
	},
	{
		settings: 'docsPattern: []',
		message: /docsPattern removed.*source\.pattern.*#migrate-from-docsdir-and-docspattern/,
		tag: '@004-FR-005',
	},
	{
		settings:
			'baseBranch: undefined, docsDir: ".", docsPattern: ["**/*.md"], source: { pattern: "*.md" }',
		message:
			/docsDir, docsPattern removed.*source\.base.*source\.pattern.*#migrate-from-docsdir-and-docspattern/,
		tag: '@004-FR-005',
	},
	{ settings: 'source: null', message: /starlight-diff: source must/, tag: '@004-FR-006' },
	{ settings: 'source: {}', message: /starlight-diff: source\.pattern must/, tag: '@004-FR-006' },
	{
		settings: 'source: { pattern: 42 }',
		message: /starlight-diff: source\.pattern must/,
		tag: '@004-FR-006',
	},
	{
		settings: 'source: { pattern: ["*.md", 42] }',
		message: /starlight-diff: source\.pattern must/,
		tag: '@004-FR-006',
	},
	{
		settings: 'source: { pattern: "../guide.md" }',
		message: /starlight-diff: source\.pattern must be relative/,
		tag: '@004-FR-006',
	},
	{
		settings: 'source: { pattern: "/guide.md" }',
		message: /starlight-diff: source\.pattern must be relative/,
		tag: '@004-FR-006',
	},
	{
		settings: 'source: { base: new URL("https://example.invalid"), pattern: "*.md" }',
		message: /starlight-diff: source\.base must resolve to a file URL/,
		tag: '@004-FR-006',
	},
];

async function insertInvalidSettings(root: string, settings: string) {
	const config = join(root, 'astro.config.mjs');
	const source = await readFile(config, 'utf8');
	await writeFile(
		config,
		source.replace('starlightDiff(plugin)', `starlightDiff({ ...plugin, ${settings} })`),
	);
}

for (const { settings, message, tag } of invalidSettings) {
	test(`rejects ${settings} before building routes`, { tag }, async ({ diffFixture }) => {
		const fixture = await diffFixture((root) => insertInvalidSettings(root, settings));
		const result = await fixture.build();
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(message);
		await expect(stat(join(fixture.siteRoot, 'dist'))).rejects.toMatchObject({ code: 'ENOENT' });
	});

	test(`rejects ${settings} at dev startup`, { tag }, async ({ diffFixture }) => {
		const fixture = await diffFixture((root) => insertInvalidSettings(root, settings));
		const result = await fixture.devFailure();
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(message);
	});
}
