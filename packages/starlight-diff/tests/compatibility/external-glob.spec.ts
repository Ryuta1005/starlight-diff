import { readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture';
import { document, write } from '../document-fixture';
import { openLivePage } from '../live-page';

const externalGlobSite = {
	sitePath: 'docs/viewer',
	externalDocs: { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**', '!README.md'] },
};
const retiredBody = 'Archived content.';
const retiredDocument = document('title: Retired page', retiredBody);
const excludedReadmes = [
	{ title: 'Excluded root README', body: 'Non-document root body.', filePath: '../README.md' },
	{ title: 'Excluded viewer README', body: 'Non-document viewer body.', filePath: 'README.md' },
];

async function prepareExternalDocs(siteRoot: string) {
	const docsRoot = dirname(siteRoot);
	await write(docsRoot, 'example.md', document('title: Example', 'Before external content.'));
	await write(docsRoot, 'retired.md', retiredDocument);
	for (const { title, body, filePath } of excludedReadmes) {
		await write(siteRoot, filePath, document(`title: ${title}`, body));
	}
}

async function editExternalDocs(siteRoot: string) {
	const docsRoot = dirname(siteRoot);
	await write(docsRoot, 'example.md', document('title: Example', 'After external content.'));
	await write(docsRoot, 'new.md', document('title: New page', 'New external content.'));
	await rm(join(docsRoot, 'retired.md'));
	for (const { filePath } of excludedReadmes) await rm(join(siteRoot, filePath));
}

async function expectExternalGlobDiffs(page: Page, origin: string) {
	const body = page.locator('main .sl-markdown-content');
	const added = body.locator('.starlight-diff-inline-added');
	const removed = body.locator('.starlight-diff-inline-removed');
	const sidebar = page.locator('#starlight__sidebar');
	const exampleLink = sidebar.locator('a').filter({ hasText: /^Example$/ });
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
	await expect(exampleLink).toHaveAttribute('data-starlight-diff', 'modified');
	await expect(addedLink).toHaveCount(1);
	await expect(deletedLink).toHaveCount(1);
	for (const { title } of excludedReadmes) {
		await expect(sidebar.getByText(title, { exact: true })).toHaveCount(0);
	}
	const [archiveResponse] = await Promise.all([
		page.waitForResponse(
			(response) =>
				response.request().isNavigationRequest() && response.url().includes('/diff/deleted/'),
		),
		deletedLink.click(),
	]);
	expect(archiveResponse.status()).toBe(200);
	await expect(page.locator('main h1')).toHaveText('Retired page');
	await expect(page.locator('main .sl-markdown-content')).toContainText(retiredBody);
	await addedLink.click();
	await expect(page).toHaveURL(/\/new\/$/);
	const addedBody = page.locator('main .sl-markdown-content');
	await expect(addedBody).toHaveText('New external content.');
	await expect(addedBody).toHaveCSS('border-left-width', '2px');
	// Compute the excluded URL independently; never obtain it from a sidebar link.
	for (const { body, filePath } of excludedReadmes) {
		const excludedId = Buffer.from(filePath).toString('base64url');
		const archive = await page.request.get(`${origin}/diff/deleted/${excludedId}/`);
		expect(archive.status()).toBe(404);
		expect(await archive.text()).not.toContain(body);
	}
	return archiveResponse.url();
}

test('shows external glob body and sidebar diffs after a build', {
	tag: ['@004-FR-002', '@005-FR-002', '@002-FR-001'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(prepareExternalDocs, externalGlobSite);
	await editExternalDocs(fixture.siteRoot);
	const built = await fixture.build();
	expect(built.code, built.stdout + built.stderr).toBe(0);
	const origin = await fixture.preview();
	for (const { filePath } of excludedReadmes) {
		const archiveId = Buffer.from(filePath).toString('base64url');
		const archivePath = join(fixture.siteRoot, 'dist/diff/deleted', archiveId, 'index.html');
		await expect(readFile(archivePath)).rejects.toMatchObject({ code: 'ENOENT' });
	}

	await page.goto(`${origin}/example/`);
	await expectExternalGlobDiffs(page, origin);
});

test('updates external glob body and sidebar diffs after live edits', {
	tag: ['@005-FR-002', '@005-FR-006', '@002-FR-001'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(prepareExternalDocs, externalGlobSite);
	const origin = await fixture.dev();
	const body = page.locator('main .sl-markdown-content');
	const sidebar = page.locator('#starlight__sidebar');
	await test.step('Given the dev server opens the unchanged Example page', async () => {
		const response = await openLivePage(page, `${origin}/example/`);
		expect(response?.status()).toBe(200);
		await expect(body).toHaveText('Before external content.');
		await expect(body.locator('.starlight-diff-inline-added')).toHaveCount(0);
		await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(0);
	});

	await test.step('When external originals change and the Example page updates', async () => {
		// Vite reloads the open page as Astro observes the changes; do not race it with page.reload().
		await Promise.all([
			page.waitForEvent('load'),
			(async () => {
				await editExternalDocs(fixture.siteRoot);
				await expect
					.poll(async () => (await page.request.get(`${origin}/new/`)).status())
					.toBe(200);
			})(),
		]);
	});

	const retiredArchiveUrl = await test.step('Then the body and sidebar reflect the changes', () =>
		expectExternalGlobDiffs(page, origin));

	// Closing the live page prevents its automatic reload from interrupting the restored route.
	const context = page.context();
	await page.close();
	const restoredPage = await context.newPage();
	await test.step('When the retired original is restored', async () => {
		await write(dirname(fixture.siteRoot), 'retired.md', retiredDocument);
	});
	await test.step('Then the published archive returns 404 and the original opens again', async () => {
		await expect
			.poll(async () => (await restoredPage.request.get(retiredArchiveUrl)).status())
			.toBe(404);
		const retiredUrl = `${origin}/retired/`;
		await expect.poll(async () => (await restoredPage.request.get(retiredUrl)).status()).toBe(200);
		const response = await openLivePage(restoredPage, retiredUrl);
		expect(response?.status()).toBe(200);
		await expect(restoredPage.locator('main .sl-markdown-content')).toHaveText(retiredBody);
		await expect(
			restoredPage
				.locator('#starlight__sidebar a[data-starlight-diff="deleted"]')
				.filter({ hasText: 'Retired page' }),
		).toHaveCount(0);
	});
});
