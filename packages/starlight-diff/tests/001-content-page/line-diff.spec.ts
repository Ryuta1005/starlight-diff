import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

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

async function resolvedColor(
	page: Page,
	property: 'background-color' | 'border-left-color' | 'color',
	token: string,
) {
	return page.evaluate(
		({ property, token }) => {
			const probe = window.document.createElement('span');
			probe.style.setProperty(property, token);
			window.document.body.append(probe);
			const resolved = getComputedStyle(probe).getPropertyValue(property);
			probe.remove();
			return resolved;
		},
		{ property, token },
	);
}

test('shows all three kinds of change in the rendered development rules', {
	tag: ['@001-FR-004', '@001-FR-005', '@001-FR-006'],
}, async ({ diffFixture, page }) => {
	const frontmatter = 'title: 開発ルール相当\nslug: ja/diff-preview';
	const fixture =
		await test.step('Given a site with an added section, removed section, and replacement', async () => {
			const created = await diffFixture(async (root) => {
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
				created.siteRoot,
				`${sources}/preview.md`,
				document(frontmatter, rulesBody({ updated: true })),
			);
			await write(
				created.siteRoot,
				`${sources}/hero.mdx`,
				document(
					'title: Hero page\ntemplate: splash\nhero:\n  title: Hero title',
					'Existing content\n\nNew hero content',
				),
			);
			const result = await created.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			return created;
		});
	const origin = await fixture.preview();
	const main = page.locator('main');
	const body = main.locator('.sl-markdown-content');
	const revised = body.locator('p').filter({ hasText: 'Node.js' });
	const backgrounds: string[] = [];
	await test.step('When the changed page is opened', () => page.goto(`${origin}/ja/diff-preview/`));
	await test.step('Then the added section, removed section, and inline replacement are rendered in place', async () => {
		await expect(main.locator('.starlight-diff-source, .d2h-diff-table')).toHaveCount(0);
		await expect(body.getByText(unchangedParagraph, { exact: true })).toHaveCount(1);
		const added = body.locator('.starlight-diff-added');
		await expect(added).toHaveCount(1);
		await expect(added).toHaveCSS('border-left-width', '2px');
		await expect(added).toHaveCSS(
			'border-left-color',
			await resolvedColor(page, 'border-left-color', 'var(--sl-color-green)'),
		);
		await expect(added.locator('h2')).toHaveText('新しい開発ガイド');
		await expect(added.locator('li')).toHaveText('インストールの準備');
		await expect(added.locator('.expressive-code pre')).toContainText('npm ci');
		await expect(body.getByRole('heading', { name: '新しい開発ガイド' })).toHaveCount(1);
		const removed = body.locator('.starlight-diff-removed');
		await expect(removed.locator('h3')).toHaveText('自動テストの実行');
		await expect(removed.locator('pre')).toContainText('npm test');
		await expect(removed).toHaveCSS('border-left-width', '2px');
		await expect(removed).toHaveCSS(
			'border-left-color',
			await resolvedColor(page, 'border-left-color', 'var(--sl-color-red)'),
		);
		await expect(removed).toHaveCSS(
			'background-color',
			await resolvedColor(page, 'background-color', 'var(--sl-color-red-low)'),
		);
		await expect(removed).toHaveCSS('text-decoration-line', 'line-through');
		const order = (await body.textContent()) ?? '';
		expect(order.indexOf('実際にローカルで起動して確認する。')).toBeLessThan(
			order.indexOf('自動テストの実行'),
		);
		expect(order.indexOf('自動テストの実行')).toBeLessThan(order.indexOf('ビルドとプレビュー'));
		await expect(page.locator('starlight-toc').getByText('自動テストの実行')).toHaveCount(0);
		await expect(revised.locator('del')).toHaveText('22');
		await expect(revised.locator('ins')).toHaveText('24');
		await expect(revised.locator('del')).toHaveCSS(
			'color',
			await resolvedColor(page, 'color', 'var(--sl-color-red-high)'),
		);
		await expect(revised.locator('ins')).toHaveCSS(
			'background-color',
			await resolvedColor(page, 'background-color', 'var(--sl-color-green-low)'),
		);
		await expect(revised).toHaveText('Node.js 2224、npm、Git を用意する。');
		await expect(revised.locator('del')).toHaveCSS('text-decoration-line', 'line-through');
	});

	await test.step('When the reader switches between light and dark themes', async () => {
		for (const theme of ['light', 'dark']) {
			await page.locator('starlight-theme-select select').first().selectOption(theme);
			await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
			backgrounds.push(
				await revised.locator('ins').evaluate((node) => getComputedStyle(node).backgroundColor),
			);
		}
	});
	await test.step('Then the added-text background follows the selected theme', async () => {
		expect(backgrounds[0]).not.toBe(backgrounds[1]);
	});

	await test.step('When the changed MDX page is opened', () => page.goto(`${origin}/ja/hero/`));
	await test.step('Then the rendered hero title and added MDX content are present', async () => {
		await expect(main.locator('h1')).toHaveText('Hero title');
		await expect(body.locator('.starlight-diff-added')).toHaveText('New hero content');
	});
	await test.step('When an unchanged page is opened', () => page.goto(`${origin}/ja/unchanged/`));
	await test.step('Then the normal body appears without diff decorations', async () => {
		await expect(body.locator(diffSelector)).toHaveCount(0);
		await expect(body).toHaveText('本文はそのままです。');
	});
});

test('uses the matching collection entry for fallback and the legacy props shape', {
	tag: '@001-FR-004',
}, async ({ diffFixture, page }) => {
	const fixture =
		await test.step('Given pages with matching and unrelated collection entries', () =>
			diffFixture(
				async (root) => {
					await write(
						root,
						`${sources}/primary.md`,
						document('title: Primary', 'original primary'),
					);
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
						new URL(
							'../../src/presentation/starlight/components/MarkdownContent.astro',
							import.meta.url,
						),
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
			));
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

	const result = await test.step('When building the site with corresponding source changes', () =>
		fixture.build());
	await test.step('Then the page resolves its matching original entry', async () => {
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
});
