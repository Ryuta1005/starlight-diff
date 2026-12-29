import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture.js';

const docs = 'src/content/docs/ja';

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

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

function document(title: string, body: string) {
	return `---\ntitle: ${title}\n---\n${body}\n`;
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

		const origin = await start(fixture);

		await test.step('Given the page opens with added, modified, and deleted entries', () =>
			page.goto(`${origin}/ja/guides/modified/`));
		const mainFrameNavigations: string[] = [];
		page.on('domcontentloaded', () => mainFrameNavigations.push(page.url()));
		const sidebar = page.locator('#starlight__sidebar');
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const changedLinks = sidebar.locator('a[data-starlight-diff]');
		const sidebarLinks = sidebar.locator('a');
		const sidebarGroups = sidebar.locator('details');
		const initialLinkItems = await sidebarLinks.evaluateAll((links) =>
			links.map((link) => ({
				href: link.getAttribute('href'),
				label: link.textContent?.trim() ?? '',
			})),
		);
		const initialGroupLabels = await sidebar
			.locator('summary')
			.evaluateAll((summaries) => summaries.map((summary) => summary.textContent?.trim() ?? ''));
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
		const markerContent = async (change: string) => {
			const link = sidebar.locator(`a[data-starlight-diff="${change}"]`);
			return link.evaluate((node) => getComputedStyle(node, '::before').content);
		};
		await test.step('Then ON mode shows changed entries and hides unchanged branches', async () => {
			await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'on');
			await expect(changedLinks).toHaveCount(3);
			await expect(sidebar.getByRole('link', { name: 'Unchanged page', exact: true })).toHaveCount(
				0,
			);
			await expect(unchangedGroup).toHaveCount(1);
			await expect(unchangedGroup).toBeHidden();
			await expect(changedParentGroup).toHaveCount(1);
			await expect(changedParentGroup).toBeVisible();
			await expect(changedNestedGroup).toHaveCount(1);
			await expect(changedNestedGroup).toBeVisible();
			await expect(sidebar.getByRole('link', { name: 'Nested unchanged page' })).toHaveCount(0);
			await expect(sidebar.locator('a[data-starlight-diff="added"]')).toHaveText('Added page');
			await expect(sidebar.locator('a[data-starlight-diff="modified"]')).toHaveText(
				'Modified page',
			);
			await expect(sidebar.locator('a[data-starlight-diff="deleted"]')).toHaveText('Deleted page');
			expect(await markerContent('added')).toContain('U');
			expect(await markerContent('modified')).toContain('M');
			expect(await markerContent('deleted')).toContain('D');
		});
		await test.step('When the reader turns diff mode off', () => toggle.click());
		await test.step('Then all links and groups return with their change markers', async () => {
			await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'off');
			expect(
				await sidebarLinks.evaluateAll((links) =>
					links.map((link) => ({
						href: link.getAttribute('href'),
						label: link.textContent?.trim() ?? '',
					})),
				),
			).toEqual(initialLinkItems);
			expect(
				await sidebar
					.locator('summary')
					.evaluateAll((summaries) =>
						summaries.map((summary) => summary.textContent?.trim() ?? ''),
					),
			).toEqual(initialGroupLabels);
			expect(
				await sidebarLinks.evaluateAll((links) =>
					links.map((link) => getComputedStyle(link).display !== 'none'),
				),
			).toEqual(initialLinkItems.map(() => true));
			expect(
				await sidebarGroups.evaluateAll((groups) =>
					groups.map((group) => getComputedStyle(group).display !== 'none'),
				),
			).toEqual(initialGroupLabels.map(() => true));
			await expect(
				sidebar.getByRole('link', { name: 'Unchanged page', exact: true }),
			).toBeVisible();
			await expect(unchangedGroup).toBeVisible();
			await expect(
				sidebar.getByRole('link', { name: 'Nested unchanged page', exact: true }),
			).toBeVisible();
			await expect(changedParentGroup).toBeVisible();
			await expect(changedNestedGroup).toBeVisible();
			await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(3);
			expect(await markerContent('added')).toContain('U');
			expect(await markerContent('modified')).toContain('M');
			expect(await markerContent('deleted')).toContain('D');
		});
		await test.step('When the reader turns diff mode on again', () => toggle.click());
		await test.step('Then only changed entries and their ancestor groups remain', async () => {
			await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'on');
			await expect(sidebar.getByRole('link', { name: 'Unchanged page', exact: true })).toHaveCount(
				0,
			);
			await expect(
				sidebar.getByRole('link', { name: 'Nested unchanged page', exact: true }),
			).toHaveCount(0);
			await expect(unchangedGroup).toBeHidden();
			await expect(changedParentGroup).toBeVisible();
			await expect(changedNestedGroup).toBeVisible();
			await expect(sidebar.locator('a[data-starlight-diff="added"]')).toBeVisible();
			await expect(sidebar.locator('a[data-starlight-diff="modified"]')).toBeVisible();
			await expect(sidebar.locator('a[data-starlight-diff="deleted"]')).toBeVisible();
			expect(mainFrameNavigations).toEqual([]);
		});
		const modifiedLink = sidebar.locator('a[data-starlight-diff="modified"]');
		await test.step('When the reader opens the modified page', () => modifiedLink.click());
		await test.step('Then the modified page opens with its updated content', async () => {
			await expect(page).toHaveURL(/\/ja\/guides\/modified\/$/);
			await expect(page.locator('main .sl-markdown-content')).toContainText('After content.');
		});
	});
}

for (const { mode, start } of fixtureModes) {
	test(`hides all sidebar links and groups when there are no changed pages (${mode})`, {
		tag: '@003-FR-004',
	}, async ({ diffFixture, page }) => {
		const fixture = await diffFixture();
		const origin = await start(fixture);

		await test.step('Given a site with no changed pages is opened', () =>
			page.goto(`${origin}/ja/`));
		const mainFrameNavigations: string[] = [];
		page.on('domcontentloaded', () => mainFrameNavigations.push(page.url()));
		const sidebar = page.locator('#starlight__sidebar');
		const links = sidebar.locator('a');
		const groups = sidebar.locator('details');
		const summaries = sidebar.locator('summary');
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		let initialLinkItems: { href: string | null; label: string }[];
		let initialGroupLabels: string[];
		await test.step('Then ON mode hides every unchanged link and group', async () => {
			await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'on');
			initialLinkItems = await links.evaluateAll((items) =>
				items.map((link) => ({
					href: link.getAttribute('href'),
					label: link.textContent?.trim() ?? '',
				})),
			);
			initialGroupLabels = await summaries.evaluateAll((items) =>
				items.map((summary) => summary.textContent?.trim() ?? ''),
			);
			expect(initialLinkItems.length).toBeGreaterThan(0);
			expect(initialGroupLabels.length).toBeGreaterThan(0);
			await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(0);
			expect(
				await links.evaluateAll((items) =>
					items.map((link) => getComputedStyle(link).display === 'none'),
				),
			).toEqual(initialLinkItems.map(() => true));
			expect(
				await groups.evaluateAll((items) =>
					items.map((group) => getComputedStyle(group).display === 'none'),
				),
			).toEqual(initialGroupLabels.map(() => true));
		});
		await test.step('When the reader turns diff mode off', () => toggle.click());
		await test.step('Then all links and groups are restored without navigation', async () => {
			await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'off');
			expect(
				await links.evaluateAll((items) =>
					items.map((link) => ({
						href: link.getAttribute('href'),
						label: link.textContent?.trim() ?? '',
					})),
				),
			).toEqual(initialLinkItems);
			expect(
				await summaries.evaluateAll((items) =>
					items.map((summary) => summary.textContent?.trim() ?? ''),
				),
			).toEqual(initialGroupLabels);
			expect(
				await links.evaluateAll((items) =>
					items.map((link) => getComputedStyle(link).display !== 'none'),
				),
			).toEqual(initialLinkItems.map(() => true));
			expect(
				await groups.evaluateAll((items) =>
					items.map((group) => getComputedStyle(group).display !== 'none'),
				),
			).toEqual(initialGroupLabels.map(() => true));
			expect(mainFrameNavigations).toEqual([]);
		});
	});
}
