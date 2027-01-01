import { markdownContentEntrypoint } from '../../src/features/bodyDiff/api';
import { expect, test } from '../diff-fixture';
import { document, sources, write } from '../document-fixture';

const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';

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

test('shows all three kinds of change in the rendered development rules', {
	tag: [
		'@001-01-FR-001',
		'@001-01-FR-002',
		'@001-01-FR-003',
		'@001-01-FR-004',
		'@001-01-FR-005',
		'@001-01-FR-006',
	],
}, async ({ diffFixture, page }) => {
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
	await expect(added).toHaveCount(4);
	for (const block of await added.all()) {
		await expect(block).toBeVisible();
		await expect(block).toHaveCSS('border-left-width', '2px');
	}
	await expect(added.filter({ hasText: '以下のコマンドを使う。' })).toHaveCount(1);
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
	await expect(revised.getByText('24', { exact: true })).toHaveText('24');
	await expect(revised).toHaveText('Node.js 2224、npm、Git を用意する。');
	await expect(revised.locator('del')).toHaveCSS('text-decoration-line', 'line-through');
	const backgrounds = [];
	for (const theme of ['light', 'dark']) {
		await page.locator('starlight-theme-select select').first().selectOption(theme);
		await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
		backgrounds.push(
			await revised
				.getByText('24', { exact: true })
				.evaluate((node) => getComputedStyle(node).backgroundColor),
		);
	}
	expect(backgrounds[0]).not.toBe(backgrounds[1]);

	await page.goto(`${origin}/ja/hero/`);
	await expect(main.locator('h1')).toHaveText('Hero title');
	await expect(body.locator('.starlight-diff-added')).toHaveText('New hero content');
	await page.goto(`${origin}/ja/unchanged/`);
	await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', 'on');
	await expect(body.locator(diffSelector)).toHaveCount(0);
	await expect(body).toHaveCSS('border-inline-start-width', '0px');
	await expect(body).toHaveText('本文はそのままです。');
});

test('uses the matching collection entry for fallback and the legacy props shape', {
	tag: '@001-01-FR-003',
}, async ({ diffFixture, page }) => {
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
			const component = markdownContentEntrypoint;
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
	const body = page.locator('html[data-starlight-diff="on"] main .sl-markdown-content');
	await page.goto(`${origin}/ja/synthetic/`);
	await expect(page.locator('main h1')).toHaveText('Synthetic page');
	await expect(page.locator(diffSelector)).toHaveCount(0);
	await expect(body).toHaveCSS('border-inline-start-width', '0px');
	await page.goto(`${origin}/404.html`);
	await expect(page.locator('main h1')).toHaveText('404');
	await expect(page.locator(diffSelector)).toHaveCount(0);
	await expect(body).toHaveCSS('border-inline-start-width', '0px');
});

test.describe('formatted and multi-paragraph edits in a built guide', () => {
	test.beforeEach(async ({ diffFixture, page }) => {
		const origin = await test.step('Given two edits separated by unchanged text', async () => {
			const source = `${sources}/guide.md`;
			const title = 'title: Build guide';
			const before = [
				'Use **legacy** `install` with [quartz](/ja/).',
				'Next steps',
				'Read the granite guide.',
			];
			const after = [
				'Use **modern** `build` with [sapphire](/ja/developer/rules/).',
				'Next steps',
				'Introduction.',
				'Read the marble guide.',
				'Summary.',
			];
			const fixture = await diffFixture((root) =>
				write(root, source, document(title, before.join('\n\n'))),
			);
			await write(fixture.siteRoot, source, document(title, after.join('\n\n')));
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			return fixture.preview();
		});
		await test.step('When opening the guide with changes visible', async () => {
			await page.goto(`${origin}/ja/guide/`);
			const toggle = page.getByRole('button', { name: '本文の差分表示' });
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		});
	});

	test('keeps current formatting and only links the new word', {
		tag: ['@001-01-FR-004', '@001-01-FR-006'],
	}, async ({ page }) => {
		const body = page.locator('main .sl-markdown-content');
		await expect(body.locator('p').filter({ hasText: 'Use' })).toHaveText(
			'Use legacymodern installbuild with quartzsapphire.',
			{ useInnerText: true },
		);
		await expect(body.locator('.starlight-diff-inline-removed')).toHaveText([
			'legacy',
			'install',
			'quartz',
		]);
		await expect(body.locator('strong .starlight-diff-inline-added')).toHaveText('modern');
		await expect(body.locator('code .starlight-diff-inline-added')).toHaveText('build');
		await expect(body.locator('a .starlight-diff-inline-added')).toHaveText('sapphire');
		await expect(body.locator('a')).toHaveText(['sapphire']);
		await test.step('When following the new link, then the current destination opens', async () => {
			const destination = new URL('/ja/developer/rules/', page.url());
			await body.getByRole('link', { name: 'sapphire', exact: true }).click();
			await expect(page).toHaveURL(destination.href);
		});
	});

	test('shows the old paragraph followed by all three new paragraphs as blocks', {
		tag: '@001-01-FR-004',
	}, async ({ page }) => {
		const body = page.locator('main .sl-markdown-content');
		const previous = 'Read the granite guide.';
		const current = ['Introduction.', 'Read the marble guide.', 'Summary.'];
		await expect(body.locator('p')).toHaveText([/^Use /, 'Next steps', previous, ...current], {
			useInnerText: true,
		});
		for (const paragraph of [previous, ...current]) {
			await expect(body.getByText(paragraph, { exact: true })).toBeVisible();
		}
		await expect(body.locator('.starlight-diff-removed')).toHaveText(previous);
		await expect(body.locator('p.starlight-diff-added')).toHaveText(current);
	});

	test('Pagefind finds current words and excludes removed words and blocks', {
		tag: '@001-01-FR-006',
	}, async ({ page }) => {
		await page.getByRole('button', { name: '検索', exact: true }).click();
		const search = page.getByRole('dialog', { name: '検索' });
		const input = search.getByRole('textbox');
		await test.step('When searching for both current words, then the guide appears', async () => {
			await input.fill('sapphire marble');
			await expect(search.locator('a[href="/ja/guide/"]')).toHaveText('Build guide');
			await expect(search.locator('mark')).toHaveText(['sapphire', 'marble']);
		});
		for (const word of ['quartz', 'granite']) {
			await test.step(`When searching for ${word}, then no results appear`, async () => {
				await input.fill(word);
				await expect(search).toContainText(`No results for ${word}`);
			});
		}
	});
});
