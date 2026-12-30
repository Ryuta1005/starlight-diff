import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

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
		const origin = await test.step('Given a custom 404 document with a visible body', async () => {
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

	test(`shows the toggle on a deleted page opened from the sidebar (${mode})`, {
		tag: '@003-FR-001',
	}, async ({ diffFixture, page }) => {
		const sourcePath = `${sources}/retired.md`;
		const origin =
			await test.step('Given a document removed after the comparison baseline', async () => {
				const fixture = await diffFixture((root) =>
					write(
						root,
						sourcePath,
						document('title: Retired guide', 'Historical instructions for the retired guide.'),
					),
				);
				await rm(join(fixture.siteRoot, sourcePath));
				return start(fixture);
			});

		await test.step('When the reader opens the deleted page from its sidebar link', async () => {
			await page.goto(`${origin}/ja/`);
			await page.locator('#starlight__sidebar a[data-starlight-diff="deleted"]').click();
			await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
		});

		await test.step('Then the historical body and the toggle are visible', async () => {
			await expect(page.locator('main h1')).toHaveText('Retired guide');
			await expect(page.locator('main .sl-markdown-content')).toContainText(
				'Historical instructions for the retired guide.',
			);
			await expect(page.getByRole('button', { name: '本文の差分表示' })).toBeVisible();
		});
	});
}
