import { readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import { document, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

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

async function setAbsoluteExternalDocsDir(siteRoot: string) {
	const absoluteDocsDir = dirname(siteRoot);
	for (const path of ['astro.config.mjs', 'src/content.config.ts']) {
		const configPath = join(siteRoot, path);
		const source = await readFile(configPath, 'utf8');
		await writeFile(configPath, source.replaceAll('".."', JSON.stringify(absoluteDocsDir)));
	}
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
	await expect(page.locator('main .starlight-diff-added')).toHaveText('New external content.');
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
	const fixture =
		await test.step('Given external originals with included and excluded patterns', () =>
			diffFixture(prepareExternalDocs, externalGlobSite));
	await test.step('When the included originals change before the site build', async () => {
		await editExternalDocs(fixture.siteRoot);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
	});
	const origin = await fixture.preview();
	await test.step('Then external body, sidebar, and excluded-document behavior match the glob', async () => {
		for (const { filePath } of excludedReadmes) {
			const archiveId = Buffer.from(filePath).toString('base64url');
			const archivePath = join(fixture.siteRoot, 'dist/diff/deleted', archiveId, 'index.html');
			await expect(readFile(archivePath)).rejects.toMatchObject({ code: 'ENOENT' });
		}

		await page.goto(`${origin}/example/`);
		await expectExternalGlobDiffs(page, origin);
	});
});

test('uses an absolute docsDir and prioritizes exclusions regardless of pattern order', {
	tag: ['@004-FR-002', '@005-FR-002', '@002-FR-001'],
}, async ({ diffFixture, page }) => {
	const fixture =
		await test.step('Given external docs with exclusions listed before includes', () =>
			diffFixture(prepareExternalDocs, {
				...externalGlobSite,
				externalDocs: {
					docsDir: '..',
					docsPattern: ['!viewer/**', '!README.md', '**/*.md'],
				},
			}));
	await setAbsoluteExternalDocsDir(fixture.siteRoot);
	await test.step('When included external docs change with the absolute directory', async () => {
		await editExternalDocs(fixture.siteRoot);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
	});
	const origin = await fixture.preview();
	await test.step('Then included diffs appear and excluded README pages remain absent', async () => {
		await page.goto(`${origin}/example/`);
		await expectExternalGlobDiffs(page, origin);
	});
});

function testEmptyDocsPattern(label: string, docsPattern: string[]) {
	test(`treats ${label} as an empty docs selection`, {
		tag: ['@004-FR-002', '@005-FR-002'],
	}, async ({ diffFixture, page }) => {
		const fixture = await test.step(`Given docsPattern is ${label}`, () =>
			diffFixture(prepareExternalDocs, {
				...externalGlobSite,
				externalDocs: { docsDir: '..', docsPattern },
			}));
		await test.step('When changed and deleted originals are built with that selection', async () => {
			await editExternalDocs(fixture.siteRoot);
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
		});
		const origin = await fixture.preview();
		await test.step('Then neither body routes nor deleted archives are generated', async () => {
			const pageResponse = await page.request.get(`${origin}/example/`);
			expect(pageResponse.status()).toBe(404);
			const retiredId = Buffer.from('../retired.md').toString('base64url');
			const archiveResponse = await page.request.get(`${origin}/diff/deleted/${retiredId}/`);
			expect(archiveResponse.status()).toBe(404);
		});
	});
}

testEmptyDocsPattern('an empty array', []);
testEmptyDocsPattern('only exclusion patterns', ['!**/*.md']);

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

	await test.step('When external originals change and the Example page is reloaded', async () => {
		await editExternalDocs(fixture.siteRoot);
		// The new route becomes available once Astro's content loader observes the addition.
		await expect.poll(async () => (await page.request.get(`${origin}/new/`)).status()).toBe(200);
		await page.reload();
	});

	const retiredArchiveUrl = await test.step('Then the body and sidebar reflect the changes', () =>
		expectExternalGlobDiffs(page, origin));

	await test.step('When the retired original is restored', async () => {
		await write(dirname(fixture.siteRoot), 'retired.md', retiredDocument);
	});
	await test.step('Then the published archive returns 404 and the original opens again', async () => {
		await expect.poll(async () => (await page.request.get(retiredArchiveUrl)).status()).toBe(404);
		const retiredUrl = `${origin}/retired/`;
		await expect.poll(async () => (await page.request.get(retiredUrl)).status()).toBe(200);
		const response = await openLivePage(page, retiredUrl);
		expect(response?.status()).toBe(200);
		await expect(body).toHaveText(retiredBody);
		await expect(
			sidebar.locator('a[data-starlight-diff="deleted"]').filter({ hasText: 'Retired page' }),
		).toHaveCount(0);
	});
});
