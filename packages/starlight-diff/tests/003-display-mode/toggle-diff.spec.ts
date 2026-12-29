import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture.js';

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

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	const sidebar = page.locator('#starlight__sidebar');
	const deletedPageLink = sidebar.getByRole('link', { name: 'Retired page' });
	await test.step('Given a page with added, removed, and replaced content opens in diff mode', async () => {
		await page.goto(`${origin}/ja/toggle/`);
		await expect(sidebar.getByRole('link', { name: 'Toggle changes' })).toBeVisible();
		await expect(deletedPageLink).toBeVisible();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
		await expect(
			body.locator('.starlight-diff-inline-removed').filter({ hasText: '22' }),
		).toHaveText('22');
	});

	await test.step('When diff mode is turned off', () => toggle.click());
	await test.step('Then only the updated content remains in the normal reading view', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(body.locator(diffSelector)).toHaveCount(0);
		await expect(body).toContainText('Use Node.js 24.');
		await expect(body).not.toContainText('Use Node.js 22.');
		await expect(body.getByRole('heading', { name: 'Retired section' })).toHaveCount(0);
		await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
		await expect(body.getByRole('heading', { name: 'Keep reading' })).toHaveCount(1);
	});

	await test.step('When diff mode is turned on again', () => toggle.click());
	await test.step('Then removed content and the new section are shown without duplication', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
		await expect(
			body.locator('.starlight-diff-inline-removed').filter({ hasText: '22' }),
		).toHaveText('22');
		await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	});

	await test.step('When diff mode is turned off for the second round trip', () => toggle.click());
	await test.step('Then the second OFF state has no diff decoration', async () => {
		await expect(body.locator(diffSelector)).toHaveCount(0);
		await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	});
	await test.step('When diff mode is turned on for the second round trip', () => toggle.click());
	await test.step('Then the second ON state restores the removed section exactly once', async () => {
		await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
		await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	});
	await test.step('When diff mode is turned off for the third round trip', () => toggle.click());
	await test.step('Then the third OFF state has no diff decoration', async () => {
		await expect(body.locator(diffSelector)).toHaveCount(0);
		await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	});
	await test.step('When diff mode is turned on for the third round trip', () => toggle.click());
	await test.step('Then the third ON state restores the removed section exactly once', async () => {
		await expect(body.locator('.starlight-diff-removed')).toContainText('Retired section');
		await expect(body.getByRole('heading', { name: 'New section' })).toHaveCount(1);
	});

	const newPageToggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given the saved selection is cleared and the new page opens', async () => {
		await page.evaluate(() => localStorage.removeItem('starlight-diff:/:body-visible'));
		await page.goto(`${origin}/ja/new/`);
		await expect(newPageToggle).toHaveAttribute('aria-pressed', 'true');
	});
	await test.step('When diff mode is turned off on the new page', () => newPageToggle.click());
	await test.step('Then the entire new page remains as normal content', async () => {
		await expect(page.locator('main .sl-markdown-content')).toContainText('New page body.');
		await expect(page.locator('main .sl-markdown-content .starlight-diff-added')).toHaveCount(0);
	});

	const archivedToggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given the deleted-page link is opened while diff mode is off', async () => {
		await deletedPageLink.click();
		await expect(archivedToggle).toBeVisible();
		await expect(archivedToggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.locator('main .deleted-page')).toContainText('Archived baseline content.');
	});
	await test.step('When diff mode is turned on on the deleted page', () => archivedToggle.click());
	await test.step('Then the baseline body remains available in diff mode', async () => {
		await expect(archivedToggle).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('main .deleted-page')).toContainText('Archived baseline content.');
	});

	const unchangedToggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given an unchanged page is opened', () => page.goto(`${origin}/ja/unchanged/`));
	await test.step('Then its toggle is available without inventing a body diff', async () => {
		await expect(unchangedToggle).toBeVisible();
		await expect(unchangedToggle).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator(`main .sl-markdown-content ${diffSelector}`)).toHaveCount(0);
	});
});
