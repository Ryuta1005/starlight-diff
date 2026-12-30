import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture';

const sourceDir = 'src/content/docs/ja';
const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

function document(title: string, body: string) {
	return `---\ntitle: ${title}\n---\n${body}\n`;
}

test('toggles added, removed, and inline changes reversibly without duplicating content', {
	tag: ['@003-FR-001', '@003-FR-002', '@003-FR-003', '@003-FR-006'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(async (root) => {
		await write(
			root,
			`${sourceDir}/toggle.md`,
			document(
				'Toggle changes',
				'## Version\n\nUse Node.js 22.\n\n## Retired section\n\nOld instructions.\n\n## Keep reading\n\nThis paragraph stays.',
			),
		);
		await write(
			root,
			`${sourceDir}/retired.md`,
			document('Retired page', 'Archived baseline content.'),
		);
		await write(
			root,
			`${sourceDir}/unchanged.md`,
			document('Unchanged page', 'This page has no body differences.'),
		);
	});
	await write(
		fixture.siteRoot,
		`${sourceDir}/toggle.md`,
		document(
			'Toggle changes',
			'## Version\n\nUse Node.js 24.\n\n## New section\n\nNew instructions.\n\n## Keep reading\n\nThis paragraph stays.',
		),
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/new.md`,
		document('New page', '## New content\n\nNew page body.'),
	);
	await rm(join(fixture.siteRoot, `${sourceDir}/retired.md`));
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.goto(`${origin}/ja/toggle/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	const sidebar = page.locator('#starlight__sidebar');
	await expect(sidebar.getByRole('link', { name: 'Toggle changes' })).toBeVisible();
	const deletedPageLink = sidebar.getByRole('link', { name: 'Retired page' });
	await expect(deletedPageLink).toBeVisible();
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
	await expect(body.locator('.starlight-diff-inline-removed').filter({ hasText: '22' })).toHaveText(
		'22',
	);

	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(body.locator(diffSelector)).toHaveCount(0);
	await expect(body).toContainText('Use Node.js 24.');
	await expect(body).not.toContainText('Use Node.js 22.');
	await expect(body.getByRole('heading', { name: 'Retired section' })).toHaveCount(0);
	await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	await expect(body.getByRole('heading', { name: 'Keep reading' })).toHaveCount(1);

	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
	await expect(body.locator('.starlight-diff-inline-removed').filter({ hasText: '22' })).toHaveText(
		'22',
	);
	await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);

	await toggle.click();
	await expect(body.locator(diffSelector)).toHaveCount(0);
	await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	await toggle.click();
	await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
	await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	await toggle.click();
	await expect(body.locator(diffSelector)).toHaveCount(0);
	await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	await toggle.click();
	await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
	await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);

	await page.evaluate(() => localStorage.removeItem('starlight-diff:/:body-visible'));
	await page.goto(`${origin}/ja/new/`);
	const newPageToggle = page.getByRole('button', { name: '本文の差分表示' });
	await expect(newPageToggle).toHaveAttribute('aria-pressed', 'true');
	await newPageToggle.click();
	await expect(page.locator('main .sl-markdown-content')).toContainText('New page body.');
	await expect(page.locator('main .sl-markdown-content .starlight-diff-added')).toHaveCount(0);

	await expect(deletedPageLink).toBeHidden();
	await newPageToggle.click();
	await deletedPageLink.click();
	const archivedToggle = page.getByRole('button', { name: '本文の差分表示' });
	await expect(archivedToggle).toBeVisible();
	await expect(archivedToggle).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText('Archived baseline content.')).toBeVisible();
	await archivedToggle.click();
	await expect(archivedToggle).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByText('Archived baseline content.')).toBeHidden();
	await expect(page.getByText('このページは削除されています。', { exact: false })).toBeVisible();
	await archivedToggle.click();
	await expect(archivedToggle).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText('Archived baseline content.')).toBeVisible();

	await page.goto(`${origin}/ja/unchanged/`);
	const unchangedToggle = page.getByRole('button', { name: '本文の差分表示' });
	await expect(unchangedToggle).toBeVisible();
	await expect(unchangedToggle).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator(`main .sl-markdown-content ${diffSelector}`)).toHaveCount(0);
});
