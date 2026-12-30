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
	const deletedPageLink = sidebar.getByRole('link', { name: 'Retired page' });
	const oldVersion = body.getByText('22', { exact: true });
	const currentVersion = body.getByText('24', { exact: true });
	const newSection = body.locator('.sl-heading-wrapper').filter({ hasText: 'New section' });

	async function expectDifferences() {
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.getByRole('heading', { name: 'Retired section' })).toBeVisible();
		await expect(body.getByRole('heading', { name: 'New section' })).toBeVisible();
		await expect(body.getByText('Old', { exact: true })).toBeVisible();
		await expect(oldVersion).toBeVisible();
		await expect(oldVersion).toHaveCSS('text-decoration-line', 'line-through');
		await expect(currentVersion).toBeVisible();
		await expect(currentVersion).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(newSection).toHaveCSS('border-inline-start-width', '2px');
	}

	await test.step('Given the modified page opens with differences visible', async () => {
		await expect(sidebar.getByRole('link', { name: 'Toggle changes' })).toBeVisible();
		await expect(deletedPageLink).toBeVisible();
		await expectDifferences();
	});

	for (const round of [1, 2, 3]) {
		await test.step(`Round ${round} off shows and reads only current text and links`, async () => {
			await toggle.click();
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			await expect(body.getByText('Retired section', { exact: true })).toBeHidden();
			await expect(body.getByText('Old', { exact: true })).toBeHidden();
			await expect(oldVersion).toBeHidden();
			await expect(currentVersion).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
			await expect(newSection).toHaveCSS('border-inline-start-width', '0px');
			await expect(body.getByRole('heading')).toHaveText([
				'Version',
				'New section',
				'Keep reading',
			]);
			await expect(body.getByRole('paragraph')).toHaveText(
				['Use Node.js 24.', 'New instructions.', 'This paragraph stays.'],
				{ useInnerText: true },
			);
			const accessibleText = await body.ariaSnapshot();
			expect(accessibleText).toContain('Use Node.js 24.');
			expect(accessibleText).not.toMatch(/Retired section|Old|22|insertion|deletion/);
			await body.locator('a[href="#version"]').press('Tab');
			await expect(body.locator('a[href="#new-section"]')).toBeFocused();
		});
		await test.step(`Round ${round} on restores each difference once`, async () => {
			await toggle.click();
			await expectDifferences();
		});
	}

	await test.step('New page keeps its text while the addition border toggles', async () => {
		await page.evaluate(() => localStorage.removeItem('starlight-diff:/:body-visible'));
		await page.goto(`${origin}/ja/new/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body).toHaveCSS('border-inline-start-width', '2px');
		await toggle.click();
		await expect(body.getByText('New page body.')).toBeVisible();
		await expect(body).toHaveCSS('border-inline-start-width', '0px');
		await expect(deletedPageLink).toBeHidden();
		await toggle.click();
		await expect(body).toHaveCSS('border-inline-start-width', '2px');
	});

	await test.step('Deleted page switches between the archive and the notice', async () => {
		await deletedPageLink.click();
		await expect(toggle).toBeVisible();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByText('Archived baseline content.')).toBeVisible();
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.getByText('Archived baseline content.')).toBeHidden();
		await expect(page.getByText('このページは削除されています。', { exact: false })).toBeVisible();
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByText('Archived baseline content.')).toBeVisible();
	});

	await test.step('Unchanged page has the toggle without differences', async () => {
		await page.goto(`${origin}/ja/unchanged/`);
		await expect(toggle).toBeVisible();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.locator(diffSelector)).toHaveCount(0);
		await expect(body).toHaveCSS('border-inline-start-width', '0px');
	});
});
