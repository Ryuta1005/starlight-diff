import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

const draftDocuments = [
	{ path: `${sources}/.draft.md`, title: 'Root draft', body: 'Registered root dotfile.' },
	{
		path: `${sources}/nested/.draft.md`,
		title: 'Nested draft',
		body: 'Registered nested dotfile.',
	},
];
const hiddenDocument = {
	path: `${sources}/.hidden/retired.md`,
	title: 'Hidden archive',
	body: 'Unregistered hidden body.',
};

async function prepareDocsLoaderSources(root: string) {
	for (const entry of [...draftDocuments, hiddenDocument])
		await write(root, entry.path, document(`title: ${entry.title}`, entry.body));
}

async function removeDocsLoaderSources(siteRoot: string) {
	for (const entry of [...draftDocuments, hiddenDocument]) await rm(join(siteRoot, entry.path));
}

async function editDocsLoaderSources(siteRoot: string) {
	for (const entry of draftDocuments)
		await write(
			siteRoot,
			entry.path,
			document(`title: ${entry.title}`, `${entry.body} Edited in the working tree.`),
		);
	await write(
		siteRoot,
		hiddenDocument.path,
		document(`title: ${hiddenDocument.title}`, 'Edited hidden body.'),
	);
}

async function expectArchivesAndSidebar(page: Page, origin: string) {
	for (const entry of draftDocuments) {
		const id = Buffer.from(entry.path).toString('base64url');
		const response = await page.request.get(`${origin}/ja/diff/deleted/${id}/`);
		expect(response.status()).toBe(200);
		expect(await response.text()).toContain(entry.body);
	}
	const hiddenId = Buffer.from(hiddenDocument.path).toString('base64url');
	const hiddenArchive = await page.request.get(`${origin}/ja/diff/deleted/${hiddenId}/`);
	expect(hiddenArchive.status()).toBe(404);
	expect(await hiddenArchive.text()).not.toContain(hiddenDocument.body);

	const deletedLinks = page.locator('#starlight__sidebar a[data-starlight-diff="deleted"]');
	await expect(deletedLinks.filter({ hasText: draftDocuments[0].title })).toHaveCount(1);
	await expect(deletedLinks.filter({ hasText: draftDocuments[1].title })).toHaveCount(1);
	await expect(deletedLinks.filter({ hasText: hiddenDocument.title })).toHaveCount(0);
}

test('matches default docsLoader dot paths after deletion in a build', {
	tag: '@004-FR-002',
}, async ({ diffFixture, page }) => {
	const fixture = await test.step('Given standard docsLoader sources on the baseline branch', () =>
		diffFixture(prepareDocsLoaderSources));
	const origin = await test.step('When the docs are deleted before the site is built', async () => {
		await removeDocsLoaderSources(fixture.siteRoot);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		return fixture.preview();
	});
	await test.step('Then registered dotfiles remain available and hidden-directory archives do not exist', async () => {
		await page.goto(`${origin}/ja/`);
		await expectArchivesAndSidebar(page, origin);
	});
});

test('matches default docsLoader dot paths after live deletion in dev', {
	tag: '@004-FR-002',
}, async ({ diffFixture, page }) => {
	const fixture = await test.step('Given standard docsLoader sources on the baseline branch', () =>
		diffFixture(prepareDocsLoaderSources));
	const origin = await fixture.dev();
	await test.step('When docs are deleted while the development server is running', async () => {
		await page.goto(`${origin}/ja/`);
		await removeDocsLoaderSources(fixture.siteRoot);
		await expect
			.poll(async () => {
				const id = Buffer.from(draftDocuments[1].path).toString('base64url');
				return (await page.request.get(`${origin}/ja/diff/deleted/${id}/`)).status();
			})
			.toBe(200);
		await page.reload();
	});
	await test.step('Then registered dotfiles remain available and hidden-directory archives do not exist', async () => {
		await expectArchivesAndSidebar(page, origin);
	});
});

test('shows edits to registered dotfiles without exposing hidden-directory edits', {
	tag: '@004-FR-002',
}, async ({ diffFixture, page }) => {
	const fixture = await test.step('Given standard docsLoader sources on the baseline branch', () =>
		diffFixture(prepareDocsLoaderSources));
	await test.step('When registered dotfiles and a hidden-directory source are edited before build', async () => {
		await editDocsLoaderSources(fixture.siteRoot);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await page.goto(`${await fixture.preview()}/ja/`);
	});
	await test.step('Then both registered drafts show their edits and the hidden source has no diff entry', async () => {
		for (const entry of draftDocuments) {
			const link = page.locator('#starlight__sidebar a').filter({ hasText: entry.title });
			await expect(link).toHaveAttribute('data-starlight-diff', 'modified');
			await link.click();
			await expect(
				page.locator('main .sl-markdown-content .starlight-diff-inline-added'),
			).toContainText('Edited in the working tree.');
		}
		await expect(
			page
				.locator('#starlight__sidebar a[data-starlight-diff="modified"]')
				.filter({ hasText: hiddenDocument.title }),
		).toHaveCount(0);
	});
});
