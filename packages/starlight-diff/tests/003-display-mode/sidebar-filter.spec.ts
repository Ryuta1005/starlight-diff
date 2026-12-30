import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../diff-fixture';
import { document as markdown, sources, write } from '../document-fixture';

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

function trackNavigations(page: Page) {
	const urls: string[] = [];
	page.on('framenavigated', (frame) => {
		if (frame === page.mainFrame()) urls.push(frame.url());
	});
	return urls;
}

async function visibleSidebar(sidebar: Locator) {
	await sidebar.evaluate(async () => {
		await document.fonts.ready;
	});
	return {
		height: await sidebar
			.locator('ul.top-level')
			.evaluate((list) => list.getBoundingClientRect().height),
		items: await sidebar.locator('summary:visible, a:visible').evaluateAll((items) =>
			items.map((item) => ({
				href: item.getAttribute('href'),
				text: item.textContent.trim(),
				label: item.getAttribute('aria-label'),
				current: item.getAttribute('aria-current'),
				color: getComputedStyle(item).color,
				background: getComputedStyle(item).backgroundColor,
				marker: getComputedStyle(item, '::before').content,
				padding: getComputedStyle(item).paddingInlineStart,
				top: item.getBoundingClientRect().top,
			})),
		),
	};
}

for (const { mode, start } of fixtureModes) {
	test(`shows U/M/D links and filters unchanged pages with the diff toggle (${mode})`, {
		tag: [
			'@002-FR-001',
			'@002-NFR-001',
			'@003-FR-002',
			'@003-FR-004',
			'@005-FR-003',
			'@005-FR-005',
		],
	}, async ({ diffFixture, page }) => {
		const modifiedPath = `${sources}/guides/modified.md`;
		const deletedPath = `${sources}/guides/deleted.md`;
		const nested = `${sources}/guides/changed-parent/nested-changes`;
		const metadata =
			'title: Modified page\nsidebar:\n  badge: Beta\n  attrs:\n    aria-label: Guide overview';
		const unchangedPages = async (root: string) => {
			await write(
				root,
				`${sources}/guides/unchanged-only/unchanged.md`,
				markdown('title: Unchanged page', 'Same content.'),
			);
			await write(
				root,
				`${nested}/unchanged.md`,
				markdown('title: Nested unchanged page', 'Same content.'),
			);
		};
		const currentPages = async (root: string) => {
			await write(root, modifiedPath, markdown(metadata, 'After content.'));
			await write(root, `${nested}/added.md`, markdown('title: Added page', 'New content.'));
		};
		const sidebar = page.locator('#starlight__sidebar');
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const modified = sidebar.locator('a[href="/ja/guides/modified/"]');
		const added = sidebar.locator('a[href="/ja/guides/changed-parent/nested-changes/added/"]');
		const deleted = sidebar.locator('a[href*="/ja/diff/deleted/"]');
		const group = (name: string) => sidebar.locator('summary').getByText(name, { exact: true });
		const nestedGroup = group('nested-changes');
		const deletedGroup = group('削除されたページ');

		const { origin, reference } =
			await test.step('Given a site with mixed changes and the same current pages without the plugin', async () => {
				const control = await diffFixture(
					async (root) => {
						await unchangedPages(root);
						await currentPages(root);
					},
					{ plugin: false },
				);
				await page.goto(`${await start(control)}/ja/guides/modified/`);
				await expect(toggle).toHaveCount(0);
				await expect(modified).toBeVisible();
				const reference = await visibleSidebar(sidebar);

				const fixture = await diffFixture(async (root) => {
					await unchangedPages(root);
					await write(root, modifiedPath, markdown(metadata, 'Before content.'));
					await write(root, deletedPath, markdown('title: Deleted page', 'Historical content.'));
				});
				await currentPages(fixture.siteRoot);
				await rm(join(fixture.siteRoot, deletedPath));
				return { origin: await start(fixture), reference };
			});

		const expectChanges = async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
			await expect(sidebar.getByRole('link')).toHaveCount(3);
			await expect(sidebar.locator('summary:visible')).toHaveText([
				'guides',
				'changed-parent',
				'nested-changes',
				'削除されたページ',
			]);
			await expect(group('unchanged-only')).toBeHidden();
			await expect(sidebar.getByRole('link', { name: /unchanged page/i })).toHaveCount(0);
			await expect(added).toBeVisible();
			await expect(added).toHaveText('Added page');
			await expect(added).toHaveAccessibleName('Added page (追加)');
			await expect(modified.getByText('Modified page', { exact: true })).toBeVisible();
			await expect(modified.getByText('Beta')).toBeVisible();
			await expect(modified).toHaveAccessibleName('Guide overview (修正)');
			await expect(modified).toHaveAttribute('aria-current', 'page');
			await expect(deletedGroup).toBeVisible();
			await expect(deleted.getByText('Deleted page', { exact: true })).toBeVisible();
			await expect(deleted.getByText('guides/', { exact: true })).toBeVisible();
			await expect(deleted).toHaveAccessibleName('Deleted page guides/ (削除)');
			const marker = (node: Element) => getComputedStyle(node, '::before').content;
			expect(await added.evaluate(marker)).toContain('U');
			expect(await modified.evaluate(marker)).toContain('M');
			expect(await deleted.evaluate(marker)).toContain('D');
		};

		await test.step('When the reader opens a modified page with diff on', async () => {
			await page.goto(`${origin}/ja/guides/modified/`);
		});
		const navigations = trackNavigations(page);
		await test.step(
			'Then only changed links and their ancestors are shown with markers and accessible names',
			expectChanges,
		);

		await test.step('When the reader collapses a mixed group and switches diff off', async () => {
			await nestedGroup.click();
			await expect(added).toBeHidden();
			await toggle.click();
		});
		await test.step('Then the group stays collapsed until opened and all original links and styles return', async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			await expect(nestedGroup).toBeVisible();
			await expect(added).toBeHidden();
			await expect(deletedGroup).toBeHidden();
			await expect(deleted).toBeHidden();
			await expect(sidebar.getByRole('link', { name: /Deleted page/ })).toHaveCount(0);
			await nestedGroup.click();
			await expect(
				sidebar.getByRole('link', { name: 'Unchanged page', exact: true }),
			).toBeVisible();
			await expect(
				sidebar.getByRole('link', { name: 'Nested unchanged page', exact: true }),
			).toBeVisible();
			await expect(group('unchanged-only')).toBeVisible();
			await expect(added).not.toHaveAttribute('aria-label');
			await expect(added).toHaveAccessibleName('Added page');
			await expect(modified).toHaveAttribute('aria-label', 'Guide overview');
			await expect(modified).toHaveAccessibleName('Guide overview');
			expect(await visibleSidebar(sidebar)).toEqual(reference);
		});
		await test.step('When the reader switches diff back on', () => toggle.click());
		await test.step('Then the change markers and filtering return without navigation', async () => {
			await expectChanges();
			expect(navigations).toEqual([]);
		});
		await test.step('When the reader follows the modified link', () => modified.click());
		await test.step('Then the original destination shows the current content', async () => {
			await expect(page).toHaveURL(`${origin}/ja/guides/modified/`);
			await expect(page.locator('main .sl-markdown-content')).toContainText('After content.');
		});
	});

	test(`hides all sidebar links and groups when there are no changed pages (${mode})`, {
		tag: '@003-FR-004',
	}, async ({ diffFixture, page }) => {
		const sidebar = page.locator('#starlight__sidebar');
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const expectEmptySidebar = async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
			await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(0);
			await expect(sidebar.locator('a:visible, details:visible, li:visible')).toHaveCount(0);
			await expect(sidebar.getByRole('link')).toHaveCount(0);
		};

		const origin = await test.step('Given an unchanged site', async () =>
			start(await diffFixture()));
		await test.step('When the reader opens the home page', async () => {
			await page.goto(`${origin}/ja/`);
		});
		await test.step('Then diff on hides every item and group', expectEmptySidebar);
		const navigations = trackNavigations(page);
		await test.step('When the reader switches diff off', () => toggle.click());
		const original =
			await test.step('Then every original link and group returns without navigation', async () => {
				await expect(toggle).toHaveAttribute('aria-pressed', 'false');
				expect(
					await sidebar
						.locator('a:visible')
						.evaluateAll((links) =>
							links.map((link) => [link.getAttribute('href'), link.textContent.trim()]).sort(),
						),
				).toEqual([
					['/ja/', 'ホーム'],
					['/ja/developer/design/overview/', '設計'],
					['/ja/developer/rules/', 'ルール一覧'],
					['/ja/developer/rules/development/', '開発ルール'],
					['/ja/developer/specs/overview/', '仕様'],
				]);
				await expect(sidebar.locator('summary:visible')).toHaveText([
					'developer',
					'design',
					'rules',
					'specs',
				]);
				expect(navigations).toEqual([]);
				return visibleSidebar(sidebar);
			});
		await test.step('When the reader reopens the site with diff off', async () => {
			await page.reload();
		});
		await test.step('Then the full sidebar is available on load', async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			expect(await visibleSidebar(sidebar)).toEqual(original);
		});
		await test.step('When the reader switches diff on', () => toggle.click());
		await test.step('Then there are still no changes to show', expectEmptySidebar);
		await test.step('When the reader switches diff back off', () => toggle.click());
		await test.step('Then all original sidebar items are available again', async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			expect(await visibleSidebar(sidebar)).toEqual(original);
		});
	});
}
