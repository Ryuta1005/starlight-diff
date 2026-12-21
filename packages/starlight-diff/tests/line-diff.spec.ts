import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from './diff-fixture.js';

const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';
const sources = 'src/content/docs/ja';

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

function document(frontmatter: string, body: string) {
	return `---\n${frontmatter}\n---\n${body}\n`;
}

const unchangedParagraph = '原則として、GitHub Spec Kit を使って開発する。';
const addedSection =
	'## 新しい開発ガイド\n\n以下のコマンドを使う。\n\n- インストールの準備\n\n```sh\nnpm ci\n```';
const removedSection = '### 自動テストの実行\n\n```sh\nnpm test\n```';

function rulesBody({ updated }: { updated: boolean }) {
	return [
		'## 開発の進め方',
		unchangedParagraph,
		updated ? addedSection : '',
		'## ローカルでの動作確認',
		'実際にローカルで起動して確認する。',
		updated ? '' : removedSection,
		'## ビルドとプレビュー',
		'ドキュメントをビルドする。',
		`Node.js ${updated ? '24' : '22'}、npm、Git を用意する。`,
		'プレビューで内容を確認する。',
	]
		.filter(Boolean)
		.join('\n\n');
}

test('shows all three kinds of change in the rendered development rules', async ({
	diffFixture,
	page,
}) => {
	const frontmatter = 'title: 開発ルール相当\nslug: ja/diff-preview';
	const fixture = await diffFixture(async (root) => {
		await write(
			root,
			`${sources}/preview.md`,
			document(frontmatter, rulesBody({ updated: false })),
		);
		await write(
			root,
			`${sources}/unchanged.md`,
			document('title: 変更なし', '本文はそのままです。'),
		);
		await write(
			root,
			`${sources}/hero.mdx`,
			document(
				'title: Hero page\ntemplate: splash\nhero:\n  title: Hero title',
				'Existing content',
			),
		);
	});
	await write(
		fixture.siteRoot,
		`${sources}/preview.md`,
		document(frontmatter, rulesBody({ updated: true })),
	);
	await write(
		fixture.siteRoot,
		`${sources}/hero.mdx`,
		document(
			'title: Hero page\ntemplate: splash\nhero:\n  title: Hero title',
			'Existing content\n\nNew hero content',
		),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.goto(`${origin}/ja/diff-preview/`);
	const main = page.locator('main');
	const body = main.locator('.sl-markdown-content');
	await expect(main.locator('.starlight-diff-source, .d2h-diff-table')).toHaveCount(0);
	await expect(body.getByText(unchangedParagraph, { exact: true })).toHaveCount(1);
	const added = body.locator('.starlight-diff-added');
	await expect(added).toHaveCount(1);
	await expect(added).toHaveCSS('border-left-width', '2px');
	await expect(added.locator('h2')).toHaveText('新しい開発ガイド');
	await expect(added.locator('li')).toHaveText('インストールの準備');
	await expect(added.locator('.expressive-code pre')).toContainText('npm ci');
	await expect(body.getByRole('heading', { name: '新しい開発ガイド' })).toHaveCount(1);
	const removed = body.locator('.starlight-diff-removed');
	await expect(removed.locator('h3')).toHaveText('自動テストの実行');
	await expect(removed.locator('pre')).toContainText('npm test');
	await expect(removed).toHaveCSS('border-left-width', '2px');
	await expect(removed).toHaveCSS('text-decoration-line', 'line-through');
	const order = (await body.textContent()) ?? '';
	expect(order.indexOf('実際にローカルで起動して確認する。')).toBeLessThan(
		order.indexOf('自動テストの実行'),
	);
	expect(order.indexOf('自動テストの実行')).toBeLessThan(order.indexOf('ビルドとプレビュー'));
	await expect(page.locator('starlight-toc').getByText('自動テストの実行')).toHaveCount(0);
	const revised = body.locator('p').filter({ hasText: 'Node.js' });
	await expect(revised.locator('del')).toHaveText('22');
	await expect(revised.locator('ins')).toHaveText('24');
	await expect(revised).toHaveText('Node.js 2224、npm、Git を用意する。');
	await expect(revised.locator('del')).toHaveCSS('text-decoration-line', 'line-through');
	const backgrounds = [];
	for (const theme of ['light', 'dark']) {
		await page.locator('starlight-theme-select select').first().selectOption(theme);
		await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
		backgrounds.push(
			await revised.locator('ins').evaluate((node) => getComputedStyle(node).backgroundColor),
		);
	}
	expect(backgrounds[0]).not.toBe(backgrounds[1]);

	await page.goto(`${origin}/ja/hero/`);
	await expect(main.locator('h1')).toHaveText('Hero title');
	await expect(body.locator('.starlight-diff-added')).toHaveText('New hero content');
	await page.goto(`${origin}/ja/unchanged/`);
	await expect(body.locator(diffSelector)).toHaveCount(0);
	await expect(body).toHaveText('本文はそのままです。');
});

test('uses the matching collection entry for fallback and the legacy props shape', async ({
	diffFixture,
	page,
}) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, `${sources}/primary.md`, document('title: Primary', 'original primary'));
			await write(root, `${sources}/other.md`, document('title: Other', 'original other'));
			await write(
				root,
				`${sources}/synthetic.md`,
				document(
					'title: Source used by a docs route\nslug: ja/synthetic-source',
					'original synthetic',
				),
			);
			await write(
				root,
				'src/pages/ja/synthetic.astro',
				`---
import StarlightPage from '@astrojs/starlight/components/StarlightPage.astro';
---
<StarlightPage frontmatter={{ title: 'Synthetic page' }}><p>Synthetic body</p></StarlightPage>
`,
			);
			const component = fileURLToPath(
				new URL('../src/components/MarkdownContent.astro', import.meta.url),
			);
			// Exercise Astro.props.entry with the installed Starlight version.
			await write(
				root,
				'src/pages/legacy-diff.astro',
				`---
import { getEntry } from 'astro:content';
import MarkdownContent from ${JSON.stringify(component)};
const entry = await getEntry('docs', 'ja/primary');
---
<html lang="ja"><body><MarkdownContent entry={entry}><p>updated primary</p></MarkdownContent></body></html>
`,
			);
		},
		{ language: 'ja-en' },
	);
	await write(
		fixture.siteRoot,
		`${sources}/primary.md`,
		document('title: Primary', 'updated primary'),
	);
	await write(fixture.siteRoot, `${sources}/other.md`, document('title: Other', 'updated other'));
	await write(
		fixture.siteRoot,
		`${sources}/synthetic.md`,
		document('title: Source used by a docs route\nslug: ja/synthetic-source', 'updated synthetic'),
	);

	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	for (const path of ['/en/primary/', '/legacy-diff/']) {
		await page.goto(`${origin}${path}`);
		await expect(page.locator('.starlight-diff-inline-added')).toHaveText('updated');
		await expect(page.locator('.starlight-diff-inline-removed')).toHaveText('original');
	}
	await page.goto(`${origin}/ja/other/`);
	await expect(page.locator('.starlight-diff-inline-added')).toHaveText('updated');
	await page.goto(`${origin}/ja/synthetic-source/`);
	await expect(page.locator('.starlight-diff-inline-added')).toHaveText('updated');
	await page.goto(`${origin}/ja/synthetic/`);
	await expect(page.locator('main h1')).toHaveText('Synthetic page');
	await expect(page.locator(diffSelector)).toHaveCount(0);
	await page.goto(`${origin}/404.html`);
	await expect(page.locator('main h1')).toHaveText('404');
	await expect(page.locator(diffSelector)).toHaveCount(0);
});

test('reflects disk changes and honors Git exclusions for untracked sources', async ({
	diffFixture,
	page,
}) => {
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

test('opens an unchanged page and fails a build with a missing local branch', async ({
	diffFixture,
	page,
}) => {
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

test('marks added and deleted documents in their existing sidebar section', async ({
	diffFixture,
	page,
}) => {
	const removedPath = `${sources}/developer/rules/retired.md`;
	const untitledPath = `${sources}/developer/rules/no-title.md`;
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				removedPath,
				document(
					'title: "Retired guide: Setup"',
					'## Setup\n\nEarlier instructions.\n\n## Setup\n\n- An old step.\n\n[Old link](/old/) and ![Old image](old.png).',
				),
			);
			await write(root, untitledPath, 'Earlier content with no title.\n');
		},
		{ defaultVisible: false },
	);
	await fixture.git('rm', `docs/${removedPath}`, `docs/${untitledPath}`);
	await write(
		fixture.siteRoot,
		`${sources}/developer/rules/new-navigation.md`,
		document('title: New guide\nslug: ja/new-navigation-slug', 'New guide content.'),
	);
	const built = await fixture.build();
	expect(built.code, built.stdout + built.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.goto(`${origin}/ja/developer/rules/`);
	const sidebar = page.locator('#starlight__sidebar');
	const section = sidebar.locator('details').filter({
		has: page.locator(':scope > summary').getByText('rules', { exact: true }),
	});
	const unchanged = section.getByRole('link', { name: '開発ルール' });
	await expect(unchanged).toBeVisible();
	await expect(unchanged).not.toHaveAttribute('data-starlight-diff');
	await expect(sidebar.locator('summary').getByText(/^(追加|削除)$/)).toHaveCount(0);
	await expect(sidebar.getByRole('link', { name: 'New guide' })).toHaveCount(1);
	const addedLink = section
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'New guide' });
	const deletedLink = section
		.locator('a[data-starlight-diff="deleted"]')
		.filter({ hasText: 'Retired guide: Setup' });
	await expect(addedLink).toBeVisible();
	await expect(deletedLink).toBeVisible();
	await expect(section.getByRole('link', { name: 'ja/developer/rules/no-title.md' })).toBeVisible();
	const marker = (node: Element) => getComputedStyle(node, '::before').content;
	expect(await addedLink.evaluate(marker)).toContain('U');
	expect(await deletedLink.evaluate(marker)).toContain('D');
	expect(await addedLink.evaluate((node) => getComputedStyle(node).color)).not.toBe(
		await deletedLink.evaluate((node) => getComputedStyle(node).color),
	);
	await addedLink.click();
	await expect(page).toHaveURL(/\/ja\/new-navigation-slug\/$/);
	await expect(page.locator('main .sl-markdown-content')).toContainText('New guide content.');
	await expect(addedLink).toHaveAttribute('aria-current', 'page');
	await deletedLink.click();
	await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
	await expect(page.locator('main h1')).toHaveText('Retired guide: Setup');
	await expect(deletedLink).toHaveAttribute('aria-current', 'page');
	const body = page.locator('main .sl-markdown-content');
	await expect(body).toContainText('Earlier instructions.');
	await expect(body.getByRole('listitem')).toHaveText('An old step.');
	await expect(body).toContainText('Old link and Old image.');
	await expect(body.locator('a, img')).toHaveCount(0);
	const toc = page.locator('starlight-toc');
	const headings = toc.getByRole('link', { name: 'Setup' });
	await expect(headings).toHaveCount(2);
	await headings.nth(1).click();
	await expect(page).toHaveURL(/#section-2$/);
	await expect(body.locator('#section-2')).toHaveText('Setup');
});

for (const mode of ['build', 'dev'] as const) {
	test(`matches external glob content for body diffs and sidebar changes (${mode})`, async ({
		diffFixture,
		page,
	}) => {
		const fixture = await diffFixture(
			async (root) => {
				const docsRoot = dirname(root);
				await write(docsRoot, 'example.md', document('title: Example', 'Before external content.'));
				await write(docsRoot, 'retired.md', document('title: Retired page', 'Archived content.'));
				await write(
					root,
					'README.md',
					document('title: Excluded viewer README', 'Non-document baseline body.'),
				);
			},
			{
				sitePath: 'docs/viewer',
				externalDocs: { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**/*.md'] },
			},
		);
		let origin = '';
		if (mode === 'dev') {
			origin = await fixture.dev();
			await openLivePage(page, `${origin}/example/`);
			await expect(page.locator('main .sl-markdown-content')).toHaveText(
				'Before external content.',
			);
			await expect(page.locator('main .starlight-diff-inline-added')).toHaveCount(0);
		}
		const docsRoot = dirname(fixture.siteRoot);
		await write(docsRoot, 'example.md', document('title: Example', 'After external content.'));
		await write(docsRoot, 'new.md', document('title: New page', 'New external content.'));
		await rm(join(docsRoot, 'retired.md'));
		await rm(join(fixture.siteRoot, 'README.md'));

		if (mode === 'build') {
			const built = await fixture.build();
			expect(built.code, built.stdout + built.stderr).toBe(0);
			origin = await fixture.preview();
			await expect(
				readFile(join(fixture.siteRoot, 'dist/diff/deleted/UkVBRE1FLm1k/index.html')),
			).rejects.toThrow();
		}
		if (mode === 'build') await page.goto(`${origin}/example/`);
		const body = page.locator('main .sl-markdown-content');
		const added = body.locator('.starlight-diff-inline-added');
		const removed = body.locator('.starlight-diff-inline-removed');
		const sidebar = page.locator('#starlight__sidebar');
		const addedLink = sidebar
			.locator('a[data-starlight-diff="added"]')
			.filter({ hasText: 'New page' });
		const deletedLink = sidebar
			.locator('a[data-starlight-diff="deleted"]')
			.filter({ hasText: 'Retired page' });

		await expect(added).toHaveCount(1);
		await expect(added).toHaveJSProperty('textContent', 'After');
		await expect(added).toHaveText('After');
		await expect(removed).toHaveText('Before');
		await expect(addedLink).toHaveCount(1);
		await expect(deletedLink).toHaveCount(1);
		await expect(sidebar.getByText('Excluded viewer README')).toHaveCount(0);
		const archiveResponse = page.waitForResponse((response) =>
			response.url().includes('/diff/deleted/'),
		);
		await deletedLink.click();
		expect((await archiveResponse).status()).toBe(200);
		await expect(page.locator('main h1')).toHaveText('Retired page');
		await expect(page.locator('main .sl-markdown-content')).toContainText('Archived content.');
		await addedLink.click();
		await expect(page).toHaveURL(/\/new\/$/);
		await expect(page.locator('main .starlight-diff-added')).toHaveText('New external content.');
		// Compute the excluded URL independently; never obtain it from a sidebar link.
		const excludedId = Buffer.from('README.md').toString('base64url');
		expect((await page.goto(`${origin}/diff/deleted/${excludedId}/`))?.status()).toBe(404);
		await expect(page.locator('main')).not.toContainText('Non-document baseline body.');
	});
}

function isViteConnected(payload: string | Buffer) {
	if (typeof payload !== 'string') return false;
	let message: unknown;
	try {
		message = JSON.parse(payload);
	} catch {
		return false;
	}
	return (
		typeof message === 'object' &&
		message !== null &&
		'type' in message &&
		message.type === 'connected'
	);
}

// Page load can finish before Vite is ready to deliver the first file change.
async function openLivePage(page: Page, url: string) {
	const { host } = new URL(url);
	const connected = page
		.waitForEvent('websocket', (socket) => {
			const endpoint = new URL(socket.url());
			return (
				endpoint.protocol === 'ws:' &&
				endpoint.host === host &&
				endpoint.pathname === '/' &&
				Boolean(endpoint.searchParams.get('token'))
			);
		})
		.then((socket) =>
			socket.waitForEvent('framereceived', ({ payload }) => isViteConnected(payload)),
		);
	const [response] = await Promise.all([page.goto(url), connected]);
	return response;
}

test('shows current source differences without rebuilding in the dev server', async ({
	diffFixture,
	page,
}) => {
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

test('refreshes current source diffs on reload when only the comparison branch advances in the dev server', async ({
	diffFixture,
	page,
}) => {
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

test('refreshes sidebar file changes while the dev server is running', async ({
	diffFixture,
	page,
}) => {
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
