import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

const originalPath = `${sources}/guide.md`;
const translationPath = 'src/content/docs/en/guide.md';
const englishUrl = '/en/guide/';
const originalTitle = 'Japanese guide';
const originalBody = 'Original Japanese instructions.';
const addedParagraph = 'Additional Japanese instructions.';
const translationTitle = 'English guide';
const translationBody = 'Independent English instructions.';

const sidebar = '#starlight__sidebar';
const body = 'main .sl-markdown-content';
const added = `${body} .starlight-diff-added`;

test('keeps a changed fallback document in the English sidebar when diff is on', {
	tag: ['@002-FR-001', '@003-FR-004'],
}, async ({ diffFixture, page }) => {
	const fixture =
		await test.step('Given an English route with a modified Japanese original', async () => {
			const site = await diffFixture(
				(root) => write(root, originalPath, document(`title: ${originalTitle}`, originalBody)),
				{ language: 'ja-en', defaultVisible: false },
			);
			await write(
				site.siteRoot,
				originalPath,
				document(`title: ${originalTitle}`, `${originalBody}\n\n${addedParagraph}`),
			);
			const result = await site.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			return site;
		});

	const link = page.locator(`${sidebar} a[href="${englishUrl}"]`);
	const toggle = page.getByRole('button', { name: 'Inline diff visibility' });

	await test.step('When the reader opens the fallback page and turns diff on', async () => {
		const response = await page.goto(`${await fixture.preview()}${englishUrl}`);
		expect(response?.status()).toBe(200);
		await expect(page.locator('main h1')).toHaveText(originalTitle);
		await expect(page.locator(body)).toContainText(addedParagraph);
		await expect(link).toBeVisible();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	});

	await test.step('Then the body shows the addition and the sidebar still shows M', async () => {
		await expect(page.locator(added)).toHaveText(addedParagraph);
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('data-starlight-diff', 'modified');
		expect(
			await link.evaluate((element) => getComputedStyle(element, '::before').content),
		).toContain('M');
	});
});

test('uses an independent translation until its removal makes the route show a changed fallback in dev', {
	tag: '@002-FR-001',
}, async ({ diffFixture, page }) => {
	const site =
		await test.step('Given a changed Japanese file and an unchanged English translation', async () => {
			const fixture = await diffFixture(
				async (root) => {
					await write(root, originalPath, document(`title: ${originalTitle}`, originalBody));
					await write(
						root,
						translationPath,
						document(`title: ${translationTitle}`, translationBody),
					);
				},
				{ language: 'ja-en', defaultVisible: false },
			);
			await write(
				fixture.siteRoot,
				originalPath,
				document(`title: ${originalTitle}`, `${originalBody}\n\n${addedParagraph}`),
			);
			return fixture;
		});
	const link = page.locator(`${sidebar} a[href="${englishUrl}"]`);

	await test.step('Given the English route renders its own unchanged translation', async () => {
		const response = await openLivePage(page, `${await site.dev()}${englishUrl}`);
		expect(response?.status()).toBe(200);
		await expect(page.locator('main h1')).toHaveText(translationTitle);
		await expect(page.locator(body)).toHaveText(translationBody);
		await expect(link).toBeVisible();
		await expect(link).not.toHaveAttribute('data-starlight-diff');
	});

	await test.step('When the English source is removed while the dev server runs', async () => {
		await rm(join(site.siteRoot, translationPath));
	});

	await test.step('Then the body and sidebar status refresh to match the Japanese original', async () => {
		await expect(page.locator('main h1')).toHaveText(originalTitle);
		await expect(page.locator(body)).toContainText(addedParagraph);
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('data-starlight-diff', 'modified');
	});
});
