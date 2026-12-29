import { readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import { document, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

const externalGlobSite = {
	sitePath: 'docs/viewer',
	externalDocs: { base: '..', pattern: ['**/*.{md,mdx}', '!viewer/**', '!README.md'] },
};

async function prepareExternalDocs(siteRoot: string) {
	const docsRoot = dirname(siteRoot);
	await write(docsRoot, 'example.md', document('title: Example', 'Before external content.'));
	await write(docsRoot, 'README.md', document('title: Excluded root README', 'Excluded original.'));
	await write(docsRoot, 'retired.md', document('title: Retired page', 'Archived content.'));
	await write(siteRoot, 'tracked.md', document('title: Excluded tracked', 'Before.'));
	await write(siteRoot, 'src/pages/originals.json.ts', probe);
	await write(
		siteRoot,
		'README.md',
		document('title: Excluded viewer README', 'Non-document baseline body.'),
	);
}

async function editExternalDocs(siteRoot: string) {
	const docsRoot = dirname(siteRoot);
	await write(docsRoot, 'example.md', document('title: Example', 'After external content.'));
	await write(docsRoot, 'new.md', document('title: New page', 'New external content.'));
	await rm(join(docsRoot, 'retired.md'));
	await rm(join(siteRoot, 'README.md'));
	await rm(join(docsRoot, 'README.md'));
	await write(siteRoot, 'tracked.md', document('title: Excluded tracked', 'After.'));
	await write(siteRoot, 'new.md', document('title: Excluded new', 'Added.'));
}

async function expectExternalGlobDiffs(page: Page, origin: string) {
	const body = page.locator('main .sl-markdown-content');
	const added = body.locator('.starlight-diff-inline-added');
	const removed = body.locator('.starlight-diff-inline-removed');
	const sidebar = page.locator('#starlight__sidebar');
	const addedLink = sidebar
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'New page' });
	const deletedLink = sidebar
		.locator('a[data-starlight-diff="deleted"]')
		.filter({ hasText: 'Retired page' });

	await expect(added).toHaveCount(1);
	await expect(added).toHaveJSProperty('textContent', 'After');
	await expect(added).toHaveText('After');
	await expect(removed).toHaveText('Before');
	await expect(addedLink).toHaveCount(1);
	await expect(deletedLink).toHaveCount(1);
	await expect(sidebar.getByText('Excluded viewer README')).toHaveCount(0);
	await expect(sidebar.getByText('Excluded root README')).toHaveCount(0);
	const archiveResponse = page.waitForResponse((response) =>
		response.url().includes('/diff/deleted/'),
	);
	await deletedLink.click();
	expect((await archiveResponse).status()).toBe(200);
	await expect(page.locator('main h1')).toHaveText('Retired page');
	await expect(page.locator('main .sl-markdown-content')).toContainText('Archived content.');
	await addedLink.click();
	await expect(page).toHaveURL(/\/new\/$/);
	await expect(page.locator('main .starlight-diff-added')).toHaveText('New external content.');
	// Compute the excluded URL independently; never obtain it from a sidebar link.
	for (const path of ['README.md', '../README.md']) {
		const id = Buffer.from(path).toString('base64url');
		expect((await page.goto(`${origin}/diff/deleted/${id}/`))?.status()).toBe(404);
	}
	const response = await page.request.get(`${origin}/originals.json`);
	expect(response.status()).toBe(200);
	expect(await response.json()).toEqual({
		docs: ['../example.md', '../new.md'],
		added: ['../new.md'],
		modified: ['../example.md'],
		deleted: ['../retired.md'],
	});
	await expect(page.locator('main')).not.toContainText('Non-document baseline body.');
}

test('shows external glob body and sidebar diffs after a build', {
	tag: ['@005-FR-002', '@002-FR-002'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(prepareExternalDocs, externalGlobSite);
	await editExternalDocs(fixture.siteRoot);
	const built = await fixture.build();
	expect(built.code, built.stdout + built.stderr).toBe(0);
	const origin = await fixture.preview();
	await expect(
		readFile(join(fixture.siteRoot, 'dist/diff/deleted/UkVBRE1FLm1k/index.html')),
	).rejects.toThrow();

	await page.goto(`${origin}/example/`);
	await expectExternalGlobDiffs(page, origin);
});

test('updates external glob body and sidebar diffs after live edits', {
	tag: ['@005-FR-006', '@002-FR-002'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(prepareExternalDocs, externalGlobSite);
	const origin = await fixture.dev();
	await openLivePage(page, `${origin}/example/`);
	await expect(page.locator('main .sl-markdown-content')).toHaveText('Before external content.');
	await expect(page.locator('main .starlight-diff-inline-added')).toHaveCount(0);

	await editExternalDocs(fixture.siteRoot);
	await expectExternalGlobDiffs(page, origin);
	await write(
		dirname(fixture.siteRoot),
		'retired.md',
		document('title: Retired page', 'Archived content.'),
	);
	const retiredArchive = `${origin}/diff/deleted/${Buffer.from('../retired.md').toString('base64url')}/`;
	await expect.poll(async () => (await page.request.get(retiredArchive)).status()).toBe(404);
	await expect.poll(async () => (await page.request.get(`${origin}/retired/`)).status()).toBe(200);
});

const probe = `import { getCollection } from 'astro:content';
import fileChanges from 'virtual:starlight-diff/file-changes';
export async function GET() {
	const docs = (await getCollection('docs')).map(({ filePath }) => filePath).sort();
	const { added, modified, deleted } = await fileChanges();
	return Response.json({ docs, added: added.sort(), modified: modified.sort(), deleted: deleted.map(({ sourcePath }) => sourcePath).sort() });
}
`;

async function preparePatternSamples(root: string) {
	for (const path of [
		'guide.md',
		'_draft.md',
		'viewer/guide.md',
		'retired.md',
		'viewer/retired.md',
	]) {
		await write(dirname(root), path, document(`title: ${path}`, 'Before.'));
	}
	await write(root, 'src/pages/originals.json.ts', probe);
}

async function editPatternSamples(root: string) {
	for (const path of ['guide.md', '_draft.md', 'viewer/guide.md']) {
		await write(dirname(root), path, document(`title: ${path}`, 'After.'));
	}
	await rm(join(dirname(root), 'retired.md'));
	await rm(join(root, 'retired.md'));
}

const patternCases = [
	{
		label: 'directory exclusion',
		pattern: ['**/*.md', '!viewer/'],
		docs: ['../_draft.md', '../guide.md'],
		deleted: ['../retired.md'],
	},
	{
		label: 'negative character class',
		pattern: '**/[!_]*.md',
		docs: ['../guide.md', 'guide.md'],
		deleted: ['../retired.md', 'retired.md'],
	},
	{ label: 'empty patterns', pattern: [], docs: [], deleted: [] },
	{ label: 'only exclusions', pattern: ['!viewer/'], docs: [], deleted: [] },
];

for (const { label, pattern, docs, deleted } of patternCases) {
	const options = { sitePath: 'docs/viewer', externalDocs: { base: '..', pattern } };
	const expected = { docs, added: [], modified: docs, deleted };
	test(`matches Astro's initial selection with ${label} in a build`, {
		tag: '@005-FR-002',
	}, async ({ diffFixture, request }) => {
		const fixture = await diffFixture(preparePatternSamples, options);
		await editPatternSamples(fixture.siteRoot);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		const response = await request.get(`${await fixture.preview()}/originals.json`);
		expect(response.status()).toBe(200);
		expect(await response.json()).toEqual(expected);
	});

	test(`matches Astro's initial selection with ${label} at dev startup`, {
		tag: '@005-FR-002',
	}, async ({ diffFixture, request }) => {
		const fixture = await diffFixture(preparePatternSamples, options);
		await editPatternSamples(fixture.siteRoot);
		const response = await request.get(`${await fixture.dev()}/originals.json`);
		expect(response.status()).toBe(200);
		expect(await response.json()).toEqual(expected);
	});
}

test('applies the edited shared pattern after restarting dev and rebuilding', {
	tag: '@005-FR-006',
}, async ({ diffFixture, request }) => {
	const fixture = await diffFixture(
		async (root) => {
			await preparePatternSamples(root);
			await write(
				dirname(root),
				'archive/retired.md',
				document('title: Archived', 'Archived original.'),
			);
			await write(dirname(root), 'archive/current.md', document('title: Current', 'Before.'));
		},
		{
			sitePath: 'docs/viewer',
			externalDocs: { base: '..', pattern: ['**/*.md', '!viewer/**', '!_draft.md'] },
		},
	);
	await editPatternSamples(fixture.siteRoot);
	await rm(join(dirname(fixture.siteRoot), 'archive/retired.md'));
	await write(
		dirname(fixture.siteRoot),
		'archive/current.md',
		document('title: Current', 'After.'),
	);
	const deletedUrl = `/diff/deleted/${Buffer.from('../archive/retired.md').toString('base64url')}/`;
	const original = await fixture.dev();
	expect((await request.get(original + deletedUrl)).status()).toBe(200);
	expect(await (await request.get(`${original}/originals.json`)).json()).toEqual({
		docs: ['../archive/current.md', '../guide.md'],
		added: [],
		modified: ['../archive/current.md', '../guide.md'],
		deleted: ['../archive/retired.md', '../retired.md'],
	});

	// The shared module controls both the loader and the comparison.
	await fixture.stopDev();
	await writeFile(
		join(fixture.siteRoot, 'docs-source.mjs'),
		"export const source = { base: '..', pattern: ['**/*.md', '!viewer/**', '!_draft.md', '!archive/**'] };",
	);
	const restarted = await fixture.dev();
	expect((await request.get(restarted + deletedUrl)).status()).toBe(404);
	expect(await (await request.get(`${restarted}/originals.json`)).json()).toEqual({
		docs: ['../guide.md'],
		added: [],
		modified: ['../guide.md'],
		deleted: ['../retired.md'],
	});

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const preview = await fixture.preview();
	expect((await request.get(preview + deletedUrl)).status()).toBe(404);
	expect(await (await request.get(`${preview}/originals.json`)).json()).toEqual({
		docs: ['../guide.md'],
		added: [],
		modified: ['../guide.md'],
		deleted: ['../retired.md'],
	});
});

test('uses the Astro root when base is absent', {
	tag: '@004-FR-006',
}, async ({ diffFixture, request }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, 'guide.md', document('title: Root guide', 'Before.'));
			await write(
				root,
				'src/content/docs/guide.md',
				document('title: Wrong guide', 'Other content.'),
			);
			await write(root, 'src/pages/originals.json.ts', probe);
		},
		{ sitePath: 'docs/viewer', externalDocs: { pattern: 'guide.md' } },
	);
	await write(fixture.siteRoot, 'guide.md', document('title: Root guide', 'After.'));
	const expected = { docs: ['guide.md'], added: [], modified: ['guide.md'], deleted: [] };
	const dev = await fixture.dev();
	expect(await (await request.get(`${dev}/originals.json`)).json()).toEqual(expected);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	expect(await (await request.get(`${await fixture.preview()}/originals.json`)).json()).toEqual(
		expected,
	);
});

test('selects the same external source with a relative base and an absolute file URL', {
	tag: '@004-FR-006',
}, async ({ diffFixture, request }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(dirname(root), 'guide.md', document('title: External guide', 'Before.'));
			await write(root, 'guide.md', document('title: Wrong guide', 'Other content.'));
			await write(root, 'src/pages/originals.json.ts', probe);
		},
		{ sitePath: 'docs/viewer', externalDocs: { base: '..', pattern: 'guide.md' } },
	);
	await write(dirname(fixture.siteRoot), 'guide.md', document('title: External guide', 'After.'));
	const expected = { docs: ['../guide.md'], added: [], modified: ['../guide.md'], deleted: [] };
	expect(await (await request.get(`${await fixture.dev()}/originals.json`)).json()).toEqual(
		expected,
	);
	await fixture.stopDev();

	const base = pathToFileURL(dirname(fixture.siteRoot)).href;
	await writeFile(
		join(fixture.siteRoot, 'docs-source.mjs'),
		`export const source = { base: new URL(${JSON.stringify(base)}), pattern: 'guide.md' };`,
	);
	expect(await (await request.get(`${await fixture.dev()}/originals.json`)).json()).toEqual(
		expected,
	);
	await fixture.stopDev();
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	expect(await (await request.get(`${await fixture.preview()}/originals.json`)).json()).toEqual(
		expected,
	);
});

for (const { label, prepareReadme } of [
	{
		label: 'modified',
		prepareReadme: (root: string) =>
			write(dirname(root), 'README.md', document('title: Excluded README', 'Before.')),
	},
	{ label: 'added', prepareReadme: async (_root: string) => {} },
]) {
	test(`excludes the ${label} README from both the loader and comparison`, {
		tag: '@005-FR-002',
	}, async ({ diffFixture, request }) => {
		const fixture = await diffFixture(async (root) => {
			await write(dirname(root), 'guide.md', document('title: Guide', 'Before.'));
			await write(root, 'src/pages/originals.json.ts', probe);
			await prepareReadme(root);
		}, externalGlobSite);
		await write(
			dirname(fixture.siteRoot),
			'README.md',
			document('title: Excluded README', 'After.'),
		);
		await write(dirname(fixture.siteRoot), 'guide.md', document('title: Guide', 'After.'));
		const expected = { docs: ['../guide.md'], added: [], modified: ['../guide.md'], deleted: [] };
		expect(await (await request.get(`${await fixture.dev()}/originals.json`)).json()).toEqual(
			expected,
		);
		await fixture.stopDev();
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		expect(await (await request.get(`${await fixture.preview()}/originals.json`)).json()).toEqual(
			expected,
		);
	});
}
