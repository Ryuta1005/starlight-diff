import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';

test('reflects disk changes and honors Git exclusions for untracked sources', {
	tag: ['@001-FR-004', '@005-FR-001', '@005-FR-003', '@005-FR-004'],
}, async ({ diffFixture, page }) => {
	const tracked = `${sources}/tracked.md`;
	const ignored = `${sources}/ignored.md`;
	const original = 'commits before\nstaging before\nworktree before';
	const fixture = await diffFixture(async (root) => {
		await write(root, tracked, document('title: Tracked', original));
	});
	const committed = original.replace('commits before', 'committed after');
	await write(fixture.siteRoot, tracked, document('title: Tracked', committed));
	await fixture.git('commit', '-qam', 'Commit one change');
	const staged = committed.replace('staging before', 'staged after');
	await write(fixture.siteRoot, tracked, document('title: Tracked', staged));
	await fixture.git('add', `docs/${tracked}`);
	await write(fixture.siteRoot, '.gitignore', `/dist/\n/.astro/\n/${tracked}\n/${ignored}\n`);
	await write(
		fixture.siteRoot,
		tracked,
		document('title: Tracked', staged.replace('worktree before', 'unstaged after')),
	);
	await write(
		fixture.siteRoot,
		`${sources}/new-file.md`,
		document('title: New file', '\n:::note\nNew note.\n:::\n\nNew paragraph.'),
	);
	await write(fixture.siteRoot, ignored, document('title: Ignored', 'ignored body'));

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.goto(`${origin}/ja/tracked/`);
	await expect(page.locator('.sl-markdown-content')).toContainText('committed');
	await expect(page.locator('.sl-markdown-content')).toContainText('staged');
	await expect(page.locator('.sl-markdown-content')).toContainText('unstaged');
	await expect(page.locator('.starlight-diff-inline-added').first()).toBeVisible();
	await page.goto(`${origin}/ja/new-file/`);
	const addedPage = page.locator('.sl-markdown-content > .starlight-diff-added');
	await expect(addedPage).toHaveCount(1);
	await expect(addedPage.locator('aside')).toContainText('New note.');
	await expect(addedPage.locator(':scope > p')).toHaveText('New paragraph.');
	await expect(page.locator('.sl-markdown-content')).not.toContainText('title: New file');
	await page.goto(`${origin}/ja/ignored/`);
	await expect(page.locator('main .sl-markdown-content')).toContainText('ignored body');
	await expect(page.locator(diffSelector)).toHaveCount(0);
});

test('opens an unchanged page and fails a build with a missing local branch', {
	tag: ['@001-FR-004', '@005-FR-007'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(async (root) => {
		await write(root, `${sources}/clean.md`, document('title: Clean page', 'clean body'));
	});
	const built = await fixture.build();
	expect(built.code, built.stdout + built.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/clean/`);
	await expect(page.locator('main h1')).toHaveText('Clean page');
	await expect(page.locator('main .sl-markdown-content')).toContainText('clean body');
	await expect(page.locator(diffSelector)).toHaveCount(0);

	const failed = await fixture.build('missing-diff-base');
	expect(failed.code).not.toBe(0);
	expect(failed.stdout + failed.stderr).toMatch(/missing-diff-base.*resolve local branch/);
});

test('shows current source differences without rebuilding in the dev server', {
	tag: '@005-FR-006',
}, async ({ diffFixture, page }) => {
	const path = `${sources}/live-diff.md`;
	const baseline = document('title: Live diff', 'Use Node.js 22 for local preview.');
	const fixture = await diffFixture((root) => write(root, path, baseline));
	const origin = await fixture.dev();
	const response = await openLivePage(page, `${origin}/ja/live-diff/`);
	expect(response?.status()).toBe(200);
	await expect(page.locator('.sl-markdown-content')).toHaveText(
		'Use Node.js 22 for local preview.',
	);
	await expect(page.locator(diffSelector)).toHaveCount(0);

	await write(fixture.siteRoot, path, baseline.replace('22', '24'));
	await expect(page.locator('.starlight-diff-inline-added')).toHaveText('24');
	await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('22');

	await write(fixture.siteRoot, path, baseline);
	await expect(page.locator('.sl-markdown-content')).toHaveText(
		'Use Node.js 22 for local preview.',
	);
	await expect(page.locator(diffSelector)).toHaveCount(0);
});

test('refreshes current source diffs on reload when only the comparison branch advances in the dev server', {
	tag: '@005-FR-006',
}, async ({ diffFixture, page }) => {
	const path = `${sources}/moving-base.md`;
	const originalBase = document('title: Moving base', 'Use Node.js 22 for local preview.');
	const currentSource = document('title: Moving base', 'Use Node.js 24 for local preview.');
	const advancedBase = document('title: Moving base', 'Use Node.js 20 for local preview.');
	const fixture = await diffFixture((root) => write(root, path, originalBase));
	await write(fixture.siteRoot, path, currentSource);
	await fixture.git('add', `docs/${path}`);
	await fixture.git('commit', '-qm', 'Commit current source');
	await fixture.git('switch', '--quiet', '-c', 'diff-base-advanced', 'diff-base');
	await write(fixture.siteRoot, path, advancedBase);
	await fixture.git('add', `docs/${path}`);
	await fixture.git('commit', '-qm', 'Advance comparison base');
	const advancedBaseCommit = (await fixture.git('rev-parse', 'HEAD')).trim();
	await fixture.git('switch', '--quiet', 'diff-work');

	const origin = await fixture.dev();
	await openLivePage(page, `${origin}/ja/moving-base/`);
	expect(await readFile(join(fixture.siteRoot, path), 'utf8')).toBe(currentSource);
	await expect(page.locator('.starlight-diff-inline-added')).toHaveText('24');
	await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('22');

	await fixture.git('update-ref', 'refs/heads/diff-base', advancedBaseCommit);

	await page.reload();
	expect(await readFile(join(fixture.siteRoot, path), 'utf8')).toBe(currentSource);
	await expect(page.locator('.starlight-diff-inline-added')).toHaveText('24');
	await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('20');
});

test('refreshes sidebar file changes while the dev server is running', {
	tag: ['@002-FR-001', '@005-FR-006'],
}, async ({ diffFixture, page }) => {
	const path = `${sources}/live-retired.md`;
	const baseline = document('title: Retired page', '## Details\n\nEarlier content.');
	const fixture = await diffFixture((root) => write(root, path, baseline));
	const origin = await fixture.dev();
	await openLivePage(page, `${origin}/ja/developer/rules/`);
	const sidebar = page.locator('#starlight__sidebar');
	await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(0);

	const addedLink = sidebar
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'New page' });
	const deletedLink = sidebar
		.locator('a[data-starlight-diff="deleted"]')
		.filter({ hasText: 'Retired page' });

	await write(fixture.siteRoot, `${sources}/live-solo.md`, document('title: Solo page', 'Solo.'));
	const soloLink = sidebar
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'Solo page' });
	await expect(soloLink).toHaveCount(1);

	await write(fixture.siteRoot, `${sources}/live-new.md`, document('title: New page', 'New.'));
	await rm(join(fixture.siteRoot, path));
	await expect(deletedLink).toHaveCount(1);
	await expect(addedLink).toHaveCount(1);
	await expect(addedLink).toHaveAttribute('href', '/ja/live-new/');
	await deletedLink.click();
	await expect(page.locator('main h1')).toHaveText('Retired page');
	await expect(page.locator('main .sl-markdown-content')).toContainText('Earlier content.');
	const archiveUrl = page.url();
	await write(fixture.siteRoot, path, baseline);
	await expect.poll(async () => (await page.request.get(archiveUrl)).status()).toBe(404);
});
