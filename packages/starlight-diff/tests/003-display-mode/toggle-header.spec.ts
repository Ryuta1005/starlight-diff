import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

const headerPath = `${sources}/header-test.md`;
const headerBefore = document('title: Header test', '\nBefore text.');
const headerAfter = document('title: Header test', '\nAfter text.');

test.describe('header controls', () => {
	test('keeps the standard header toggle operable by keyboard and on narrow screens', {
		tag: ['@003-FR-001', '@003-NFR-002', '@003-NFR-003'],
	}, async ({ diffFixture, page }) => {
		const fixture = await diffFixture(async (root) => {
			await write(root, headerPath, headerBefore);
		});
		await write(fixture.siteRoot, headerPath, headerAfter);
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
				await write(root, headerPath, headerBefore);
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
		await write(fixture.siteRoot, headerPath, headerAfter);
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
				await write(root, headerPath, headerBefore);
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
		await write(fixture.siteRoot, headerPath, headerAfter);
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

	test('uses the English accessible label and state text for an English locale', {
		tag: '@003-NFR-002',
	}, async ({ diffFixture, page }) => {
		const englishPath = 'src/content/docs/en/header-test.md';
		const fixture = await diffFixture(
			async (root) => {
				await write(root, englishPath, headerBefore);
			},
			{ language: 'en' },
		);
		await write(fixture.siteRoot, englishPath, headerAfter);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await page.goto(`${await fixture.preview()}/en/header-test/`);

		const toggle = page.getByRole('button', { name: 'Inline diff visibility' });
		await expect(toggle).toContainText('Diff ON');
		await toggle.click();
		await expect(toggle).toContainText('Diff OFF');
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	});
});

test.describe('toggle behavior by page type', () => {
	type Fixture = {
		build: () => Promise<{ code: number; stdout: string; stderr: string }>;
		preview: () => Promise<string>;
		dev: () => Promise<string>;
	};

	const fixtureModes = [
		{
			mode: 'build',
			start: async (fixture: Fixture) => {
				const result = await fixture.build();
				expect(result.code, result.stdout + result.stderr).toBe(0);
				return fixture.preview();
			},
		},
		{ mode: 'dev', start: (fixture: Fixture) => fixture.dev() },
	] as const;

	const toggleSelector = '[data-starlight-diff-toggle-button]';

	test('does not render a toggle on the generated 404 page', { tag: '@003-FR-001' }, async ({
		diffFixture,
		page,
	}) => {
		const fixture = await diffFixture(async (root) => {
			await write(root, headerPath, headerBefore);
		});
		await write(fixture.siteRoot, headerPath, headerAfter);
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		const response = await page.goto(`${await fixture.preview()}/missing-page/`);
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveCount(0);
	});

	for (const { mode, start } of fixtureModes) {
		test(`shows an operable toggle for a normal document named guides/404 (${mode})`, {
			tag: ['@003-FR-001', '@003-FR-002'],
		}, async ({ diffFixture, page }) => {
			const sourcePath = `${sources}/guides/404.md`;
			const addedParagraph = 'New paragraph in the numbered guide.';
			const origin =
				await test.step('Given a normal guide named 404 with a newly added paragraph', async () => {
					const fixture = await diffFixture((root) =>
						write(root, sourcePath, document('title: Numbered guide', 'Existing guide content.')),
					);
					await write(
						fixture.siteRoot,
						sourcePath,
						document('title: Numbered guide', `Existing guide content.\n\n${addedParagraph}`),
					);
					return start(fixture);
				});

			await test.step('When the reader navigates to the guide', async () => {
				const response = await page.goto(`${origin}/ja/guides/404/`);
				expect(response?.status()).toBe(200);
				await expect(page.locator('main h1')).toHaveText('Numbered guide');
			});

			await test.step('Then the guide offers a button that turns off the added paragraph highlight', async () => {
				const toggle = page.getByRole('button', { name: '本文の差分表示' });
				const addition = page.locator('main .starlight-diff-added');
				await expect(addition).toHaveText(addedParagraph);
				await expect(toggle).toBeVisible();
				await toggle.click();
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				await expect(addition).toHaveCount(0);
				await expect(page.locator('main .sl-markdown-content')).toContainText(addedParagraph);
			});
		});

		test(`omits the toggle on a custom error page that returns HTTP 404 (${mode})`, {
			tag: '@003-FR-001',
		}, async ({ diffFixture, page }) => {
			const origin =
				await test.step('Given a custom 404 document with a visible body', async () => {
					const fixture = await diffFixture((root) =>
						write(
							root,
							'src/content/docs/404.md',
							document('title: Custom missing page', 'Custom details for missing documents.'),
						),
					);
					return start(fixture);
				});

			await test.step('When the reader opens a missing URL', async () => {
				const response = await page.goto(`${origin}/missing-page/`);
				expect(response?.status()).toBe(404);
			});

			await test.step('Then the custom body is rendered and no toggle is present', async () => {
				await expect(page.locator('main')).toContainText('Custom details for missing documents.');
				await expect(page.locator(toggleSelector)).toHaveCount(0);
			});
		});

		test(`omits the toggle on a synthetic page whose URL contains diff/deleted (${mode})`, {
			tag: '@003-FR-001',
		}, async ({ diffFixture, page }) => {
			const origin =
				await test.step('Given a synthetic StarlightPage outside the archive route', async () => {
					const fixture = await diffFixture((root) =>
						write(
							root,
							'src/pages/ja/guide/diff/deleted/help.astro',
							`---
import StarlightPage from '@astrojs/starlight/components/StarlightPage.astro';
---
<StarlightPage frontmatter={{ title: 'Synthetic help' }}>
  <p>Help from a synthetic page.</p>
</StarlightPage>
`,
						),
					);
					return start(fixture);
				});

			await test.step('When the reader opens the synthetic page', async () => {
				const response = await page.goto(`${origin}/ja/guide/diff/deleted/help/`);
				expect(response?.status()).toBe(200);
			});

			await test.step('Then the synthetic body is rendered and no toggle is present', async () => {
				await expect(page.locator('main')).toContainText('Help from a synthetic page.');
				await expect(page.locator(toggleSelector)).toHaveCount(0);
			});
		});

		test(`keeps the historical body and table of contents when toggling a deleted page (${mode})`, {
			tag: ['@002-FR-001', '@003-FR-001', '@003-FR-004', '@003-FR-006'],
		}, async ({ diffFixture, page }) => {
			const sourcePath = `${sources}/retired.md`;
			const historicalBody = 'Historical instructions for the retired guide.';
			const historicalHeading = 'Previous setup';
			const origin =
				await test.step('Given a document removed after the comparison baseline', async () => {
					const fixture = await diffFixture((root) =>
						write(
							root,
							sourcePath,
							document('title: Retired guide', `## ${historicalHeading}\n\n${historicalBody}`),
						),
					);
					await rm(join(fixture.siteRoot, sourcePath));
					return start(fixture);
				});

			const sidebar = page.locator('#starlight__sidebar');
			const retired = sidebar.getByRole('link', { name: /Retired guide/ });
			const home = sidebar.locator('a[href="/ja/"]');
			const toggle = page.getByRole('button', { name: '本文の差分表示' });
			const toc = page.locator('starlight-toc').getByRole('link', { name: historicalHeading });
			const expectHistoricalContent = async () => {
				await expect(page.locator('main h1')).toHaveText('Retired guide');
				await expect(page.locator('main').getByText(historicalBody, { exact: true })).toBeVisible();
				await expect(toc).toBeVisible();
				await expect(toc).toHaveAttribute('href', '#section-1');
				await expect(page.locator('main #section-1')).toHaveText(historicalHeading);
			};

			await test.step('When the reader opens the deleted page with diff on', async () => {
				expect((await page.goto(`${origin}/ja/`))?.status()).toBe(200);
				await expect(toggle).toHaveAttribute('aria-pressed', 'true');
				await expect(retired).toHaveAttribute('data-starlight-diff', 'deleted');
				await retired.click();
			});

			await test.step('Then the historical body and table of contents are visible with diff on', async () => {
				await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
				await expect(toggle).toHaveAttribute('aria-pressed', 'true');
				await expect(home).toBeHidden();
				await expectHistoricalContent();
			});

			await test.step('When the reader switches diff off on the archive', async () => {
				await toggle.click();
			});

			await test.step('Then the historical content remains and the unchanged home link returns', async () => {
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				await expect(home).toBeVisible();
				await expectHistoricalContent();
			});

			await test.step('When the reader returns home and follows the deleted link with diff off', async () => {
				await home.click();
				await expect(page).toHaveURL(`${origin}/ja/`);
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				await expect(retired).toHaveAttribute('data-starlight-diff', 'deleted');
				await retired.click();
			});

			await test.step('Then the same historical content is available with diff off', async () => {
				await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				await expectHistoricalContent();
			});
		});
	}
});
