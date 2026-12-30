import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture';
import { document, sources, write } from '../document-fixture';

const headerPath = `${sources}/header-test.md`;
const headerBefore = document('title: Header test', '\nBefore text.');
const headerAfter = document('title: Header test', '\nAfter text.');

test.describe('header controls', () => {
	test('omits a manually embedded toggle when comparison is disabled', {
		tag: '@003-FR-001',
	}, async ({ diffFixture, page }) => {
		const fixture =
			await test.step('Given a custom header with the public toggle and comparison disabled', async () => {
				return diffFixture(
					async (root) => {
						await write(root, headerPath, headerBefore);
						await write(
							root,
							'src/components/CustomHeader.astro',
							`---
import DiffToggle from 'starlight-diff/components/DiffToggle.astro';
---
<header><DiffToggle /></header>
`,
						);
					},
					{
						baseBranch: null,
						componentOverrides: { Header: './src/components/CustomHeader.astro' },
					},
				);
			});
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await test.step('When the reader opens a normal document', async () => {
			const response = await page.goto(`${await fixture.preview()}/ja/header-test/`);
			expect(response?.status()).toBe(200);
		});
		await test.step('Then the document is displayed without a toggle button', async () => {
			await expect(page.locator('main')).toContainText('Before text.');
			await expect(page.locator('[data-starlight-diff-toggle-button]')).toHaveCount(0);
		});
	});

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

	const notice = 'このページは削除されています。差分表示を ON にすると閲覧できます';
	const sourcePath = `${sources}/retired.md`;
	const historicalBody = 'Historical instructions for the retired guide.';
	const historicalHeading = 'Previous setup';
	const writeArchiveSource = (root: string) =>
		write(
			root,
			sourcePath,
			document('title: Retired guide', `## ${historicalHeading}\n\n${historicalBody}`),
		);

	async function expectArchiveNotice(page: Page, archiveUrl: string) {
		await expect(page).toHaveURL(archiveUrl);
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		await expect(toggle).toBeEnabled();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page).toHaveTitle(notice);
		const main = page.locator('main');
		await expect(main.getByText(notice, { exact: true })).toBeVisible();
		await expect(main.getByText('Retired guide', { exact: true })).toBeHidden();
		await expect(main.getByText(historicalBody, { exact: true })).toBeHidden();
		await expect(main.locator('#section-1')).toBeHidden();
		await expect(page.getByRole('link', { name: historicalHeading })).toHaveCount(0);
		expect(await page.locator('body').ariaSnapshot()).not.toMatch(
			/Retired guide|Previous setup|Historical instructions/,
		);
	}

	test('synchronizes the initial title and route announcement with archive visibility', {
		tag: ['@003-FR-005', '@003-FR-006'],
	}, async ({ diffFixture, page }) => {
		const fixture = await diffFixture(writeArchiveSource, {
			clientRouter: true,
			defaultVisible: false,
		});
		await rm(join(fixture.siteRoot, sourcePath));
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		const origin = await fixture.preview();
		await page.goto(`${origin}/ja/`);
		await page.getByRole('button', { name: '本文の差分表示' }).click();
		await page.getByRole('link', { name: /Retired guide/ }).click();
		await expect(page.locator('[aria-live="assertive"]')).toHaveText('Retired guide');
		const archiveUrl = page.url();

		await test.step('Turning off also removes the old title from the accessible page', async () => {
			await page.getByRole('button', { name: '本文の差分表示' }).click();
			await expectArchiveNotice(page, archiveUrl);
		});
		await test.step('Saved ON restores the title without waiting for the controller', async () => {
			await page.getByRole('button', { name: '本文の差分表示' }).click();
			await page.route('**/*.js', (route) => route.abort());
			await page.reload();
			await expect(page.getByRole('button', { name: '本文の差分表示' })).toBeDisabled();
			await expect(page).toHaveTitle('Retired guide');
			await expect(page.getByText(historicalBody)).toBeVisible();
		});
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
				const addition = page.locator('main').getByText(addedParagraph, { exact: true });
				const hasHighlight = () =>
					page
						.locator('main .sl-markdown-content *')
						.filter({ hasText: addedParagraph })
						.evaluateAll((nodes) =>
							nodes.some((node) => getComputedStyle(node).borderInlineStartWidth !== '0px'),
						);
				await expect(addition).toBeVisible();
				expect(await hasHighlight()).toBe(true);
				await expect(toggle).toBeVisible();
				await toggle.click();
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				await expect(addition).toBeVisible();
				expect(await hasHighlight()).toBe(false);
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

		test(`switches between the archive and a deletion notice at the same URL (${mode})`, {
			tag: ['@002-FR-001', '@003-FR-001', '@003-FR-004', '@003-FR-006'],
		}, async ({ diffFixture, page }) => {
			const origin =
				await test.step('Given a document removed after the comparison baseline', async () => {
					const fixture = await diffFixture(writeArchiveSource);
					await rm(join(fixture.siteRoot, sourcePath));
					return start(fixture);
				});

			const sidebar = page.locator('#starlight__sidebar');
			const retired = sidebar.getByRole('link', { name: /Retired guide/ });
			const home = sidebar.locator('a[href="/ja/"]');
			const toggle = page.getByRole('button', { name: '本文の差分表示' });
			const toc = page.locator('starlight-toc').getByRole('link', { name: historicalHeading });
			const title = page.locator('main').getByText('Retired guide', { exact: true });
			const body = page.locator('main').getByText(historicalBody, { exact: true });
			const mobileSummary = page.locator('mobile-starlight-toc summary');
			const expectHistoricalContent = async () => {
				await expect(toggle).toHaveAttribute('aria-pressed', 'true');
				await expect(page).toHaveTitle(/Retired guide/);
				await expect(page.getByText(notice)).toBeHidden();
				await expect(page.locator('main h1')).toHaveText('Retired guide');
				await expect(title).toBeVisible();
				await expect(body).toBeVisible();
				await expect(page.locator('main #section-1')).toHaveText(historicalHeading);
				await expect(page.locator('main #section-1')).toBeVisible();
			};

			await test.step('When the reader opens the deleted page with diff on', async () => {
				expect((await page.goto(`${origin}/ja/`))?.status()).toBe(200);
				await expect(toggle).toHaveAttribute('aria-pressed', 'true');
				await expect(retired).toHaveAttribute('data-starlight-diff', 'deleted');
				await retired.click();
			});

			const archiveUrl =
				await test.step('Then the archive shows the title, body and table of contents', async () => {
					await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
					await expect(home).toBeHidden();
					await expectHistoricalContent();
					await expect(toc).toBeVisible();
					await expect(toc).toHaveAttribute('href', '#section-1');
					return page.url();
				});

			await test.step('When the reader switches diff off', () => toggle.click());

			await test.step('Then the notice replaces the archive and the home link returns', async () => {
				await expectArchiveNotice(page, archiveUrl);
				await expect(home).toBeVisible();
				await expect(retired).toHaveCount(0);
			});

			await test.step('When the reader switches diff back on', () => toggle.click());

			await test.step('Then the same archive and table of contents return', async () => {
				await expect(page).toHaveURL(archiveUrl);
				await expectHistoricalContent();
				await expect(toc).toBeVisible();
				await expect(toc).toHaveAttribute('href', '#section-1');
			});

			await test.step('When the reader switches diff off on a narrow screen', async () => {
				await page.setViewportSize({ width: 390, height: 844 });
				await expect(mobileSummary).toBeVisible();
				await toggle.click();
			});
			await test.step('Then the mobile table of contents also disappears', async () => {
				await expectArchiveNotice(page, archiveUrl);
				await expect(mobileSummary).toBeHidden();
			});
			await test.step('When the reader switches diff back on and opens the mobile table of contents', async () => {
				await toggle.click();
				await mobileSummary.click();
			});
			await test.step('Then the historical section is reachable again', async () => {
				await expect(page).toHaveURL(archiveUrl);
				await expectHistoricalContent();
				await page.getByRole('link', { name: historicalHeading }).click();
				await expect(page).toHaveURL(`${archiveUrl}#section-1`);
			});

			const skipLink = page.getByRole('link', { name: 'コンテンツにスキップ' });
			const destination = page.locator('main :target');
			await test.step('With diff off, skipping to content reaches the deletion notice', async () => {
				await toggle.click();
				await skipLink.press('Enter');
				await expect(destination).toBeVisible();
				await expect(destination).toHaveText(notice);
			});
			await test.step('With diff back on, skipping to content reaches the archived heading', async () => {
				await toggle.click();
				await skipLink.press('Enter');
				await expect(destination).toBeVisible();
				await expect(destination).toHaveRole('heading');
				await expect(destination).toHaveText('Retired guide');
			});
		});

		test(`returns 404 without a notice or toggle for an unknown archive in both modes (${mode})`, {
			tag: ['@003-FR-001', '@003-FR-006'],
		}, async ({ diffFixture, page }) => {
			const toggle = page.getByRole('button', { name: '本文の差分表示' });
			const origin = await test.step('Given a site with diff on', async () => {
				const origin = await start(await diffFixture());
				await page.goto(`${origin}/ja/`);
				await expect(toggle).toHaveAttribute('aria-pressed', 'true');
				return origin;
			});
			const missingUrl = `${origin}/ja/diff/deleted/unknown/`;
			const expectMissing = async () => {
				await expect(page.getByText(notice)).toHaveCount(0);
				await expect(page.locator(toggleSelector)).toHaveCount(0);
			};
			await test.step('When the reader visits a missing archive', async () => {
				expect((await page.goto(missingUrl))?.status()).toBe(404);
			});
			await test.step('Then neither notice nor toggle is offered', expectMissing);
			await test.step('When the reader turns diff off and revisits the same missing archive', async () => {
				await page.goto(`${origin}/ja/`);
				await toggle.click();
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				expect((await page.goto(missingUrl))?.status()).toBe(404);
			});
			await test.step('Then the 404 still has no notice or toggle', expectMissing);
		});

		test(`opens a deleted URL directly and from history with diff off (${mode})`, {
			tag: ['@003-FR-001', '@003-FR-004', '@003-FR-005', '@003-FR-006'],
		}, async ({ diffFixture, page }) => {
			const origin =
				await test.step('Given a site with a deleted guide and a saved OFF choice', async () => {
					const fixture = await diffFixture(writeArchiveSource);
					await rm(join(fixture.siteRoot, sourcePath));
					const origin = await start(fixture);
					await page.goto(`${origin}/ja/`);
					const toggle = page.getByRole('button', { name: '本文の差分表示' });
					await expect(toggle).toHaveAttribute('aria-pressed', 'true');
					await toggle.click();
					await expect(toggle).toHaveAttribute('aria-pressed', 'false');
					return origin;
				});
			const archiveUrl = `${origin}/ja/diff/deleted/${Buffer.from(sourcePath).toString('base64url')}/`;
			await test.step('When the reader visits the archive URL directly', async () => {
				expect((await page.goto(archiveUrl))?.status()).toBe(200);
			});
			await test.step('Then the deletion notice is shown', () =>
				expectArchiveNotice(page, archiveUrl));
			await test.step('When the reader goes home and returns through history', async () => {
				await page.locator('#starlight__sidebar a[href="/ja/"]').click();
				await expect(page).toHaveURL(`${origin}/ja/`);
				await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveAttribute(
					'aria-pressed',
					'false',
				);
				await expect(page.getByRole('link', { name: /Retired guide/ })).toHaveCount(0);
				await page.goBack();
			});
			await test.step('Then the notice remains at the same URL', () =>
				expectArchiveNotice(page, archiveUrl));
		});
	}
});
