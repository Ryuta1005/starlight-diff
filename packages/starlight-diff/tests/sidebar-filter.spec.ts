import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from './diff-fixture.js';

const docs = 'src/content/docs/ja';

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

function document(title: string, body: string) {
	return `---\ntitle: ${title}\n---\n${body}\n`;
}

for (const mode of ['build', 'dev'] as const) {
	test(`shows U/M/D links and filters unchanged pages with the diff toggle (${mode})`, async ({
		diffFixture,
		page,
	}) => {
		const modifiedPath = `${docs}/guides/modified.md`;
		const deletedPath = `${docs}/guides/deleted.md`;
		const unchangedPath = `${docs}/guides/unchanged-only/unchanged.md`;
		const nestedUnchangedPath = `${docs}/guides/changed-parent/nested-changes/unchanged.md`;
		const nestedAddedPath = `${docs}/guides/changed-parent/nested-changes/added.md`;
		const fixture = await diffFixture(async (root) => {
			await write(root, modifiedPath, document('Modified page', 'Before content.'));
			await write(root, deletedPath, document('Deleted page', 'Historical content.'));
			await write(root, unchangedPath, document('Unchanged page', 'Same content.'));
			await write(root, nestedUnchangedPath, document('Nested unchanged page', 'Same content.'));
		});

		await write(fixture.siteRoot, modifiedPath, document('Modified page', 'After content.'));
		await rm(join(fixture.siteRoot, deletedPath));
		await write(fixture.siteRoot, nestedAddedPath, document('Added page', 'New content.'));

		let origin: string;
		if (mode === 'build') {
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			origin = await fixture.preview();
		} else {
			origin = await fixture.dev();
		}

		await page.goto(`${origin}/ja/guides/modified/`);
		const sidebar = page.locator('#starlight__sidebar');
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const changedLinks = sidebar.locator('a[data-starlight-diff]');
		const unchangedGroup = sidebar
			.locator('summary')
			.filter({ hasText: /^unchanged-only$/ })
			.locator('xpath=..');
		const changedParentGroup = sidebar
			.locator('summary')
			.filter({ hasText: /^changed-parent$/ })
			.locator('xpath=..');
		const changedNestedGroup = changedParentGroup
			.locator('summary')
			.filter({ hasText: /^nested-changes$/ })
			.locator('xpath=..');
		await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'on');
		await expect(changedLinks).toHaveCount(3);
		await expect(sidebar.getByRole('link', { name: 'Unchanged page', exact: true })).toHaveCount(0);
		await expect(unchangedGroup).toHaveCount(1);
		await expect(unchangedGroup).toBeHidden();
		await expect(changedParentGroup).toHaveCount(1);
		await expect(changedParentGroup).toBeVisible();
		await expect(changedNestedGroup).toHaveCount(1);
		await expect(changedNestedGroup).toBeVisible();
		await expect(sidebar.getByRole('link', { name: 'Nested unchanged page' })).toHaveCount(0);

		const markerContent = async (change: string) => {
			const link = sidebar.locator(`a[data-starlight-diff="${change}"]`);
			return link.evaluate((node) => getComputedStyle(node, '::before').content);
		};
		await expect(sidebar.locator('a[data-starlight-diff="added"]')).toHaveText('Added page');
		await expect(sidebar.locator('a[data-starlight-diff="modified"]')).toHaveText('Modified page');
		await expect(sidebar.locator('a[data-starlight-diff="deleted"]')).toHaveText('Deleted page');
		expect(await markerContent('added')).toContain('U');
		expect(await markerContent('modified')).toContain('M');
		expect(await markerContent('deleted')).toContain('D');

		await toggle.click();
		await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'off');
		await expect(sidebar.getByRole('link', { name: 'Unchanged page', exact: true })).toBeVisible();
		await expect(unchangedGroup).toBeVisible();
		await expect(
			sidebar.getByRole('link', { name: 'Nested unchanged page', exact: true }),
		).toBeVisible();
		await expect(changedParentGroup).toBeVisible();
		await expect(changedNestedGroup).toBeVisible();
		await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(3);

		await toggle.click();
		await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'on');
		await expect(sidebar.getByRole('link', { name: 'Unchanged page', exact: true })).toHaveCount(0);
		await expect(
			sidebar.getByRole('link', { name: 'Nested unchanged page', exact: true }),
		).toHaveCount(0);
		await expect(unchangedGroup).toBeHidden();
		await expect(changedParentGroup).toBeVisible();
		await expect(changedNestedGroup).toBeVisible();
		const modifiedLink = sidebar.locator('a[data-starlight-diff="modified"]');
		await modifiedLink.click();
		await expect(page).toHaveURL(/\/ja\/guides\/modified\/$/);
		await expect(page.locator('main .sl-markdown-content')).toContainText('After content.');
	});
}
