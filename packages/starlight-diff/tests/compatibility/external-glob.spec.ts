import { readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

for (const mode of ['build', 'dev'] as const) {
	test(`matches external glob content for body diffs and sidebar changes (${mode})`, async ({
		diffFixture,
		page,
	}) => {
		const fixture = await diffFixture(
			async (root) => {
				const docsRoot = dirname(root);
				await write(docsRoot, 'example.md', document('title: Example', 'Before external content.'));
				await write(docsRoot, 'retired.md', document('title: Retired page', 'Archived content.'));
				await write(
					root,
					'README.md',
					document('title: Excluded viewer README', 'Non-document baseline body.'),
				);
			},
			{
				sitePath: 'docs/viewer',
				externalDocs: { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**/*.md'] },
			},
		);
		let origin = '';
		if (mode === 'dev') {
			origin = await fixture.dev();
			await openLivePage(page, `${origin}/example/`);
			await expect(page.locator('main .sl-markdown-content')).toHaveText(
				'Before external content.',
			);
			await expect(page.locator('main .starlight-diff-inline-added')).toHaveCount(0);
		}
		const docsRoot = dirname(fixture.siteRoot);
		await write(docsRoot, 'example.md', document('title: Example', 'After external content.'));
		await write(docsRoot, 'new.md', document('title: New page', 'New external content.'));
		await rm(join(docsRoot, 'retired.md'));
		await rm(join(fixture.siteRoot, 'README.md'));

		if (mode === 'build') {
			const built = await fixture.build();
			expect(built.code, built.stdout + built.stderr).toBe(0);
			origin = await fixture.preview();
			await expect(
				readFile(join(fixture.siteRoot, 'dist/diff/deleted/UkVBRE1FLm1k/index.html')),
			).rejects.toThrow();
		}
		if (mode === 'build') await page.goto(`${origin}/example/`);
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
	});
}
