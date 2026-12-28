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

	await deletedPageLink.click();
	const archivedToggle = page.getByRole('button', { name: '本文の差分表示' });
	await expect(archivedToggle).toBeVisible();
	await expect(archivedToggle).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('main .deleted-page')).toContainText('Archived baseline content.');
	await archivedToggle.click();
	await expect(archivedToggle).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('main .deleted-page')).toContainText('Archived baseline content.');

	await page.goto(`${origin}/ja/unchanged/`);
	const unchangedToggle = page.getByRole('button', { name: '本文の差分表示' });
	await expect(unchangedToggle).toBeVisible();
	await expect(unchangedToggle).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator(`main .sl-markdown-content ${diffSelector}`)).toHaveCount(0);
});

test('preserves an explicit value on an added ordered-list item when toggling diff decoration', {
	tag: '@003-FR-003',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(async (root) => {
		await write(root, `${sourceDir}/ordered-list.md`, document('Ordered list', '1. Existing item'));
	});
	await write(
		fixture.siteRoot,
		`${sourceDir}/ordered-list.md`,
		document('Ordered list', '1. Existing item\n2. Added item'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	const addedItemPattern =
		/<li\b(?=[^>]*\bclass="[^"]*\bstarlight-diff-added\b[^"]*")[^>]*>[\s\S]*?Added item[\s\S]*?<\/li>/g;
	await page.route('**/ja/ordered-list/', async (route) => {
		const response = await route.fetch();
		const html = await response.text();
		expect([...html.matchAll(addedItemPattern)]).toHaveLength(1);

		let modifiedItems = 0;
		const patchedHtml = html.replace(addedItemPattern, (item) => {
			modifiedItems++;
			return item.replace(/<li\b/, '<li value="12"');
		});
		expect(modifiedItems).toBe(1);
		await route.fulfill({ response, body: patchedHtml });
	});
	await page.goto(`${origin}/ja/ordered-list/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	const addedItem = body.locator('ol > li').filter({ hasText: 'Added item' });
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(addedItem).toHaveCount(1);
	await expect(addedItem).toHaveAttribute('value', '12');
	await expect(addedItem).toBeVisible();
	await expect(addedItem).toHaveClass(/starlight-diff-added/);

	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(addedItem).toHaveAttribute('value', '12');
	await expect(addedItem).toBeVisible();
	await expect(addedItem).not.toHaveClass(/starlight-diff-added/);

	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(addedItem).toHaveAttribute('value', '12');
	await expect(addedItem).toBeVisible();
	await expect(addedItem).toHaveClass(/starlight-diff-added/);
});
