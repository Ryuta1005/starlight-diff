import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';

test('shows committed, staged, and unstaged edits as distinct browser diffs', {
	tag: ['@004-FR-001', '@005-FR-001'],
}, async ({ diffFixture, page }) => {
	const tracked = `${sources}/tracked.md`;
	const original =
		'Committed edit: Original.\n\nStaged edit: Original.\n\nUnstaged edit: Original.';
	const fixture =
		await test.step('Given a baseline document with three independently tracked edits', () =>
			diffFixture((root) => write(root, tracked, document('title: Tracked', original))));
	const committed = original.replace('Committed edit: Original.', 'Committed edit: CommitValue.');
	await write(fixture.siteRoot, tracked, document('title: Tracked', committed));
	await fixture.git('commit', '-qam', 'Commit one change');
	const staged = committed.replace('Staged edit: Original.', 'Staged edit: IndexValue.');
	await write(fixture.siteRoot, tracked, document('title: Tracked', staged));
	await fixture.git('add', `docs/${tracked}`);
	const unstaged = staged.replace('Unstaged edit: Original.', 'Unstaged edit: WorktreeValue.');
	await write(fixture.siteRoot, tracked, document('title: Tracked', unstaged));

	const result =
		await test.step('When building the site with committed, staged, and unstaged edits', () =>
			fixture.build());
	const origin = await fixture.preview();
	await test.step('When the reader opens the edited document', () =>
		page.goto(`${origin}/ja/tracked/`));
	await test.step('Then all three edits appear as distinct additions', async () => {
		expect(result.code, result.stdout + result.stderr).toBe(0);
		const additions = page.locator('main .sl-markdown-content .starlight-diff-inline-added');
		await expect(additions.filter({ hasText: /^CommitValue$/ })).toBeVisible();
		await expect(additions.filter({ hasText: /^WorktreeValue$/ })).toBeVisible();
		await expect(additions.filter({ hasText: /^IndexValue$/ })).toBeVisible();
	});
});

test('shows an untracked original as an added sidebar entry and renders its body as added', {
	tag: ['@001-FR-004', '@005-FR-003'],
}, async ({ diffFixture, page }) => {
	const fixture = await test.step('Given a clean repository', () => diffFixture());
	await write(
		fixture.siteRoot,
		`${sources}/new-file.md`,
		document('title: New file', '\n:::note\nNew note.\n:::\n\nNew paragraph.'),
	);

	const result = await test.step('When building with the new untracked original', () =>
		fixture.build());
	const origin = await fixture.preview();
	await test.step('When the reader opens the sidebar', () => page.goto(`${origin}/ja/`));
	const addedLink = page.locator('#starlight__sidebar').getByRole('link', { name: 'New file' });
	await test.step('Then the page is marked and rendered as newly added content', async () => {
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await expect(addedLink).toHaveAttribute('data-starlight-diff', 'added');
	});
	await test.step('When the reader opens the added sidebar entry', () => addedLink.click());
	await test.step('Then the rendered body is marked as added without exposing frontmatter', async () => {
		await expect(page).toHaveURL(/\/ja\/new-file\/$/);
		const addedPage = page.locator('.sl-markdown-content > .starlight-diff-added');
		await expect(addedPage).toHaveCount(1);
		await expect(addedPage.locator('aside')).toContainText('New note.');
		await expect(addedPage.locator(':scope > p')).toHaveText('New paragraph.');
		await expect(page.locator('.sl-markdown-content')).not.toContainText('title: New file');
	});
});

test('renders an ignored untracked original without diff decorations', {
	tag: '@005-FR-004',
}, async ({ diffFixture, page }) => {
	const ignored = `${sources}/ignored.md`;
	const fixture =
		await test.step('Given an empty repository with an ignore rule for a new original', () =>
			diffFixture());
	await write(fixture.siteRoot, '.gitignore', `/${ignored}\n`);
	await write(fixture.siteRoot, ignored, document('title: Ignored', 'ignored body'));

	const result = await test.step('When building with the ignored untracked original', () =>
		fixture.build());
	const origin = await fixture.preview();
	await test.step('When the ignored original page is opened', () =>
		page.goto(`${origin}/ja/ignored/`));
	await test.step('Then its body is available without diff decoration', async () => {
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await expect(page.locator('main .sl-markdown-content')).toContainText('ignored body');
		await expect(page.locator(diffSelector)).toHaveCount(0);
	});
});

test('shows edits to a tracked original that matches a Git ignore pattern', {
	tag: '@005-FR-004',
}, async ({ diffFixture, page }) => {
	const tracked = `${sources}/tracked.md`;
	const fixture =
		await test.step('Given a tracked original that will match a Git ignore pattern', () =>
			diffFixture((root) =>
				write(root, tracked, document('title: Tracked', 'Tracked content: Before.')),
			));
	await write(fixture.siteRoot, '.gitignore', `/${tracked}\n`);
	await write(fixture.siteRoot, tracked, document('title: Tracked', 'Tracked content: After.'));

	const result = await test.step('When building after editing the tracked ignored original', () =>
		fixture.build());
	const origin = await fixture.preview();
	await test.step('When the edited tracked page is opened', () =>
		page.goto(`${origin}/ja/tracked/`));
	await test.step('Then the tracked edit remains visible as a diff', async () => {
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await expect(
			page
				.locator('main .sl-markdown-content .starlight-diff-inline-added')
				.filter({ hasText: /^After$/ }),
		).toBeVisible();
	});
});

test('renders an unchanged original without diff decorations', {
	tag: '@001-FR-004',
}, async ({ diffFixture, page }) => {
	const fixture = await test.step('Given an unchanged baseline original', () =>
		diffFixture(async (root) => {
			await write(root, `${sources}/clean.md`, document('title: Clean page', 'clean body'));
		}));
	await test.step('When building and opening the unchanged original', async () => {
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await page.goto(`${await fixture.preview()}/ja/clean/`);
	});
	await test.step('Then its normal content appears without diff decoration', async () => {
		await expect(page.locator('main h1')).toHaveText('Clean page');
		await expect(page.locator('main .sl-markdown-content')).toContainText('clean body');
		await expect(page.locator(diffSelector)).toHaveCount(0);
	});
});

test('shows current source differences without rebuilding in the dev server', {
	tag: '@005-FR-006',
}, async ({ diffFixture, page }) => {
	const path = `${sources}/live-diff.md`;
	const baseline = document('title: Live diff', 'Use Node.js 22 for local preview.');
	const fixture = await test.step('Given a development server with an unchanged document', () =>
		diffFixture((root) => write(root, path, baseline)));
	const origin = await fixture.dev();
	await test.step('When the reader opens the unchanged document', async () => {
		const response = await openLivePage(page, `${origin}/ja/live-diff/`);
		expect(response?.status()).toBe(200);
		await expect(page.locator('.sl-markdown-content')).toHaveText(
			'Use Node.js 22 for local preview.',
		);
		await expect(page.locator(diffSelector)).toHaveCount(0);
	});

	await test.step('When the document is edited while the server runs', () =>
		write(fixture.siteRoot, path, baseline.replace('22', '24')));
	await test.step('Then reloading reflects the edit without rebuilding', async () => {
		await expect(page.locator('.starlight-diff-inline-added')).toHaveText('24');
		await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('22');
	});

	await test.step('When the document is restored to its baseline', () =>
		write(fixture.siteRoot, path, baseline));
	await test.step('Then diff decoration disappears after the live update', async () => {
		await expect(page.locator('.sl-markdown-content')).toHaveText(
			'Use Node.js 22 for local preview.',
		);
		await expect(page.locator(diffSelector)).toHaveCount(0);
	});
});

test('refreshes current source diffs on reload when only the comparison branch advances in the dev server', {
	tag: '@005-FR-006',
}, async ({ diffFixture, page }) => {
	const path = `${sources}/moving-base.md`;
	const originalBase = document('title: Moving base', 'Use Node.js 22 for local preview.');
	const currentSource = document('title: Moving base', 'Use Node.js 24 for local preview.');
	const advancedBase = document('title: Moving base', 'Use Node.js 20 for local preview.');
	const fixture =
		await test.step('Given a local baseline branch and a changed working document', () =>
			diffFixture((root) => write(root, path, originalBase)));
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
	await test.step('When the reader opens the document before the comparison base advances', () =>
		openLivePage(page, `${origin}/ja/moving-base/`));
	await test.step('Then the original base difference is visible', async () => {
		expect(await readFile(join(fixture.siteRoot, path), 'utf8')).toBe(currentSource);
		await expect(page.locator('.starlight-diff-inline-added')).toHaveText('24');
		await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('22');
	});

	await test.step('When the comparison branch advances and the page is reloaded', async () => {
		await fixture.git('update-ref', 'refs/heads/diff-base', advancedBaseCommit);
		await page.reload();
	});
	await test.step('Then the page shows the difference against the new branch tip', async () => {
		expect(await readFile(join(fixture.siteRoot, path), 'utf8')).toBe(currentSource);
		await expect(page.locator('.starlight-diff-inline-added')).toHaveText('24');
		await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('20');
	});
});

test('refreshes sidebar file changes while the dev server is running', {
	tag: ['@002-FR-001', '@005-FR-006'],
}, async ({ diffFixture, page }) => {
	const path = `${sources}/live-retired.md`;
	const baseline = document('title: Retired page', '## Details\n\nEarlier content.');
	const fixture =
		await test.step('Given a development server with an unchanged page and sidebar', () =>
			diffFixture((root) => write(root, path, baseline)));
	const origin = await fixture.dev();
	await test.step('When the unchanged rules page is opened', () =>
		openLivePage(page, `${origin}/ja/developer/rules/`));
	const sidebar = page.locator('#starlight__sidebar');
	await test.step('Then no sidebar diff entries exist initially', async () => {
		await expect(sidebar.locator('a[data-starlight-diff]')).toHaveCount(0);
	});

	const addedLink = sidebar
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'New page' });
	const deletedLink = sidebar
		.locator('a[data-starlight-diff="deleted"]')
		.filter({ hasText: 'Retired page' });

	await test.step('When a single new original is added', () =>
		write(fixture.siteRoot, `${sources}/live-solo.md`, document('title: Solo page', 'Solo.')));
	const soloLink = sidebar
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'Solo page' });
	await expect(soloLink).toHaveCount(1);

	await test.step('When another page is added and the original page is deleted', async () => {
		await write(fixture.siteRoot, `${sources}/live-new.md`, document('title: New page', 'New.'));
		await rm(join(fixture.siteRoot, path));
	});
	await test.step('Then added and deleted entries appear and the deleted page opens', async () => {
		await expect(deletedLink).toHaveCount(1);
		await expect(addedLink).toHaveCount(1);
		await expect(addedLink).toHaveAttribute('href', '/ja/live-new/');
		await deletedLink.click();
		await expect(page.locator('main h1')).toHaveText('Retired page');
		await expect(page.locator('main .sl-markdown-content')).toContainText('Earlier content.');
	});
	const archiveUrl = page.url();
	await test.step('When the deleted original is restored', () =>
		write(fixture.siteRoot, path, baseline));
	await test.step('Then the stale deleted archive returns 404', async () => {
		await expect.poll(async () => (await page.request.get(archiveUrl)).status()).toBe(404);
	});
});
