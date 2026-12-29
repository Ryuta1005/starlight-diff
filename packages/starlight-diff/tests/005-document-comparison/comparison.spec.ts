import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';

test('shows committed, staged, and unstaged edits as distinct browser diffs', {
	tag: '@005-FR-001',
}, async ({ diffFixture, page }) => {
	const tracked = `${sources}/tracked.md`;
	const original =
		'Committed edit: Original.\n\nStaged edit: Original.\n\nUnstaged edit: Original.';
	const fixture = await diffFixture((root) =>
		write(root, tracked, document('title: Tracked', original)),
	);
	const committed = original.replace('Committed edit: Original.', 'Committed edit: CommitValue.');
	await write(fixture.siteRoot, tracked, document('title: Tracked', committed));
	await fixture.git('commit', '-qam', 'Commit one change');
	const staged = committed.replace('Staged edit: Original.', 'Staged edit: IndexValue.');
	await write(fixture.siteRoot, tracked, document('title: Tracked', staged));
	await fixture.git('add', `docs/${tracked}`);
	const unstaged = staged.replace('Unstaged edit: Original.', 'Unstaged edit: WorktreeValue.');
	await write(fixture.siteRoot, tracked, document('title: Tracked', unstaged));

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/tracked/`);
	const additions = page.locator('main .sl-markdown-content .starlight-diff-inline-added');
	await expect(additions.filter({ hasText: /^CommitValue$/ })).toBeVisible();
	await expect(additions.filter({ hasText: /^WorktreeValue$/ })).toBeVisible();
	await expect(additions.filter({ hasText: /^IndexValue$/ })).toBeVisible();
});

test('shows an untracked original as an added sidebar entry and renders its body as added', {
	tag: ['@001-FR-004', '@005-FR-003'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture();
	await write(
		fixture.siteRoot,
		`${sources}/new-file.md`,
		document('title: New file', '\n:::note\nNew note.\n:::\n\nNew paragraph.'),
	);

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/`);
	const addedLink = page.locator('#starlight__sidebar').getByRole('link', { name: 'New file' });
	await expect(addedLink).toHaveAttribute('data-starlight-diff', 'added');
	await addedLink.click();
	await expect(page).toHaveURL(/\/ja\/new-file\/$/);
	const addedPage = page.locator('.sl-markdown-content > .starlight-diff-added');
	await expect(addedPage).toHaveCount(1);
	await expect(addedPage.locator('aside')).toContainText('New note.');
	await expect(addedPage.locator(':scope > p')).toHaveText('New paragraph.');
	await expect(page.locator('.sl-markdown-content')).not.toContainText('title: New file');
});

test('renders an ignored untracked original without diff decorations', {
	tag: '@005-FR-004',
}, async ({ diffFixture, page }) => {
	const ignored = `${sources}/ignored.md`;
	const fixture = await diffFixture();
	await write(fixture.siteRoot, '.gitignore', `/${ignored}\n`);
	await write(fixture.siteRoot, ignored, document('title: Ignored', 'ignored body'));

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/ignored/`);
	await expect(page.locator('main .sl-markdown-content')).toContainText('ignored body');
	await expect(page.locator(diffSelector)).toHaveCount(0);
});

test('shows edits to a tracked original that matches a Git ignore pattern', {
	tag: '@005-FR-004',
}, async ({ diffFixture, page }) => {
	const tracked = `${sources}/tracked.md`;
	const fixture = await diffFixture((root) =>
		write(root, tracked, document('title: Tracked', 'Tracked content: Before.')),
	);
	await write(fixture.siteRoot, '.gitignore', `/${tracked}\n`);
	await write(fixture.siteRoot, tracked, document('title: Tracked', 'Tracked content: After.'));

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/tracked/`);
	await expect(
		page
			.locator('main .sl-markdown-content .starlight-diff-inline-added')
			.filter({ hasText: /^After$/ }),
	).toBeVisible();
});

test('renders an unchanged original without diff decorations', {
	tag: '@001-FR-004',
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

const standardProbe = `import { getCollection } from 'astro:content';
import fileChanges from 'virtual:starlight-diff/file-changes';
export async function GET() {
	const entries = (await getCollection('docs')).map(({ id, filePath }) => [filePath, id]).sort();
	const { modified } = await fileChanges();
	return Response.json({ entries, modified: modified.sort() });
}
`;

const sourceLayouts = [
	{
		label: 'repository root',
		sitePath: '.',
		srcDir: 'src',
		generateId: false,
		guideId: 'en/guide-slug',
	},
	{
		label: 'nested Astro project',
		sitePath: 'docs/viewer',
		srcDir: 'src',
		generateId: false,
		guideId: 'en/guide-slug',
	},
	{
		label: 'custom srcDir and IDs',
		sitePath: 'docs/viewer',
		srcDir: 'site-src',
		generateId: true,
		guideId: 'en/custom-guide',
	},
];

for (const { label, sitePath, srcDir, generateId, guideId } of sourceLayouts) {
	const originals = [
		'.draft.md',
		'_draft.md',
		'_internal/guide.md',
		'.internal/guide.md',
		'guide.md',
		'nested/guide.mdx',
	];
	const docsRoot = `${srcDir}/content/docs/en`;
	const allowed = ['.draft.md', '_internal/guide.md', 'guide.md', 'nested/guide.mdx'].map(
		(path) => `${docsRoot}/${path}`,
	);
	const options = { language: 'en', sitePath, srcDir, generateId } as const;
	const frontmatter = new Map([['guide.md', 'title: Guide\nslug: en/guide-slug']]);

	async function writeOriginals(root: string, body: string) {
		for (const path of originals) {
			await write(
				root,
				`${docsRoot}/${path}`,
				document(frontmatter.get(path) ?? `title: ${path}`, body),
			);
		}
	}

	async function prepare(root: string) {
		await writeOriginals(root, 'Before content.');
		await write(root, `${srcDir}/pages/selection.json.ts`, standardProbe);
	}

	for (const { mode, start } of [
		{
			mode: 'build',
			start: async (fixture: {
				build: () => Promise<{ code: number; stdout: string; stderr: string }>;
				preview: () => Promise<string>;
				dev: () => Promise<string>;
			}) => {
				const result = await fixture.build();
				expect(result.code, result.stdout + result.stderr).toBe(0);
				return fixture.preview();
			},
		},
		{ mode: 'dev', start: (fixture: { dev: () => Promise<string> }) => fixture.dev() },
	]) {
		test(`keeps standard docs selection in ${label} (${mode})`, { tag: '@005-FR-002' }, async ({
			diffFixture,
			page,
		}) => {
			const fixture = await diffFixture(prepare, options);
			await writeOriginals(fixture.siteRoot, 'After content.');
			const origin = await start(fixture);
			const response = await page.request.get(`${origin}/selection.json`);
			expect(response.status()).toBe(200);
			const { entries, modified } = await response.json();
			expect(entries.map(([filePath]: [string, string]) => filePath)).toEqual(allowed);
			expect(modified).toEqual(allowed);
			expect(entries).toContainEqual([`${docsRoot}/guide.md`, guideId]);
			expect((await page.goto(`${origin}/${guideId}/`))?.status()).toBe(200);
			await expect(page.locator('main .starlight-diff-inline-removed')).toHaveText('Before');
			await expect(page.locator('main .starlight-diff-inline-added')).toHaveText('After');
		});
	}
}
