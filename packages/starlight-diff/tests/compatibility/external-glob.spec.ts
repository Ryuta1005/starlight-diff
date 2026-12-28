import { readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import { document, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

const externalGlobSite = {
	sitePath: 'docs/viewer',
	externalDocs: { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**/*.md'] },
};

async function prepareExternalDocs(siteRoot: string) {
	const docsRoot = dirname(siteRoot);
	await write(docsRoot, 'example.md', document('title: Example', 'Before external content.'));
	await write(docsRoot, 'retired.md', document('title: Retired page', 'Archived content.'));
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
	const excludedId = Buffer.from('README.md').toString('base64url');
	expect((await page.goto(`${origin}/diff/deleted/${excludedId}/`))?.status()).toBe(404);
	await expect(page.locator('main')).not.toContainText('Non-document baseline body.');
}

test('shows external glob body and sidebar diffs after a build', async ({ diffFixture, page }) => {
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

test('updates external glob body and sidebar diffs after live edits', async ({
	diffFixture,
	page,
}) => {
	const fixture = await diffFixture(prepareExternalDocs, externalGlobSite);
	const origin = await fixture.dev();
	await openLivePage(page, `${origin}/example/`);
	await expect(page.locator('main .sl-markdown-content')).toHaveText('Before external content.');
	await expect(page.locator('main .starlight-diff-inline-added')).toHaveCount(0);

	await editExternalDocs(fixture.siteRoot);
	await expectExternalGlobDiffs(page, origin);
});
