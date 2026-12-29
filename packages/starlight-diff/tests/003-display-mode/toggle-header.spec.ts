import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture.js';

const sourcePath = 'src/content/docs/ja/header-test.md';

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

function document() {
	return '---\ntitle: Header test\n---\n\nBefore text.\n';
}

test('keeps the standard header toggle operable by keyboard and on narrow screens', {
	tag: ['@003-FR-001', '@003-NFR-002', '@003-NFR-003'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(async (root) => {
		await write(root, sourcePath, document());
	});
	await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto(`${origin}/ja/header-test/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	await expect(toggle).toBeVisible();
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	const themeSelect = page.getByRole('combobox', { name: 'テーマの選択' });
	await expect(themeSelect).toBeVisible();
	await expect(toggle).toHaveJSProperty('tagName', 'BUTTON');
	await toggle.focus();
	await page.keyboard.press('Enter');
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(toggle).toBeFocused();
	await page.keyboard.press('Space');
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(toggle).toBeFocused();

	await page.setViewportSize({ width: 390, height: 844 });
	await expect(toggle).toBeVisible();
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('preserves custom Header and ThemeSelect content while adding the automatic toggle', {
	tag: '@003-NFR-001',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, sourcePath, document());
			await write(
				root,
				'src/components/SiteHeader.astro',
				`---
import BuiltInHeader from '@astrojs/starlight/components/Header.astro';
---
<div data-testid="site-header"><span>Site header content</span><BuiltInHeader /></div>
`,
			);
			await write(
				root,
				'src/components/SiteThemeSelect.astro',
				'<div data-testid="site-theme-control">Custom theme control</div>\n',
			);
		},
		{
			componentOverrides: {
				Header: './src/components/SiteHeader.astro',
				ThemeSelect: './src/components/SiteThemeSelect.astro',
			},
		},
	);
	await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/header-test/`);

	await expect(page.getByTestId('site-header')).toContainText('Site header content');
	await expect(page.getByRole('banner').getByTestId('site-theme-control')).toBeVisible();
	await expect(page.getByRole('button', { name: '本文の差分表示' })).toBeVisible();
});

test('uses a manually embedded toggle in a custom header without duplicating it', {
	tag: ['@003-NFR-001', '@003-NFR-003'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, sourcePath, document());
			await write(
				root,
				'src/components/CustomHeader.astro',
				`---
import DiffToggle from 'starlight-diff/components/DiffToggle.astro';
---
<header><span>Independent theme controls</span><DiffToggle /></header>
`,
			);
		},
		{ componentOverrides: { Header: './src/components/CustomHeader.astro' } },
	);
	await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(`${await fixture.preview()}/ja/header-test/`);

	await expect(page.locator('header.header')).toContainText('Independent theme controls');
	const toggles = page.getByRole('button', { name: '本文の差分表示' });
	await expect(page.locator('[data-starlight-diff-toggle-button]:visible')).toHaveCount(1);
	await toggles.click();
	await expect(toggles).toHaveAttribute('aria-pressed', 'false');
});

test('does not render a toggle on the generated 404 page', { tag: '@003-FR-001' }, async ({
	diffFixture,
	page,
}) => {
	const fixture = await diffFixture(async (root) => {
		await write(root, sourcePath, document());
	});
	await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const response = await page.goto(`${await fixture.preview()}/missing-page/`);
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveCount(0);
});

test('uses the English accessible label and state text for an English locale', {
	tag: '@003-NFR-002',
}, async ({ diffFixture, page }) => {
	const englishPath = 'src/content/docs/en/header-test.md';
	const fixture = await diffFixture(
		async (root) => {
			await write(root, englishPath, '---\ntitle: Header test\n---\n\nBefore text.\n');
		},
		{ language: 'en' },
	);
	await write(fixture.siteRoot, englishPath, '---\ntitle: Header test\n---\n\nAfter text.\n');
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/en/header-test/`);

	const toggle = page.getByRole('button', { name: 'Inline diff visibility' });
	await expect(toggle).toContainText('Diff ON');
	await toggle.click();
	await expect(toggle).toContainText('Diff OFF');
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});
