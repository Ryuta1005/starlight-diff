import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../diff-fixture';
import { document, sources, write } from '../document-fixture';
import type { DiffFixtureOptions } from '../fixture-site';
import { openLivePage } from '../live-page';

const sidebarTags = { tag: '@002-FR-001' };
const rulesDirectory = `${sources}/developer/rules`;
const configuredSidebar = [
	{ label: 'Home', link: '/' },
	{ label: 'Custom rules', items: [{ autogenerate: { directory: 'developer/rules' } }] },
];

type Fixture = {
	build: () => Promise<{ code: number; stdout: string; stderr: string }>;
	preview: () => Promise<string>;
	dev: () => Promise<string>;
};

async function startBuiltPreview(fixture: Fixture) {
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	return fixture.preview();
}

const fixtureModes = [
	{ mode: 'build', start: startBuiltPreview },
	{ mode: 'dev', start: (fixture: Fixture) => fixture.dev() },
] as const;

function deletedGroup(page: Page) {
	return page.locator('#starlight__sidebar ul.top-level > li:last-child > details').filter({
		has: page.locator('summary').getByText(/^(削除されたページ|Deleted pages)$/),
	});
}

async function showArchives(page: Page) {
	const toggle = page.getByRole('button', { name: /^(本文の差分表示|Inline diff visibility)$/ });
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(deletedGroup(page)).toBeHidden();
	await toggle.click();
	await expect(deletedGroup(page)).toBeVisible();
}

test.describe('sidebar placement', () => {
	async function prepareDeletedDirectory(root: string) {
		await write(
			root,
			`${rulesDirectory}/nested/retired.mdx`,
			document('title: Nested retired', 'Archived nested body.'),
		);
		await write(
			root,
			'src/pages/folder-state.json.ts',
			`import { getCollection } from 'astro:content';
	export async function GET() {
		return new Response(JSON.stringify((await getCollection('docs')).filter(({ id }) => id === 'ja/developer/rules' || id.startsWith('ja/developer/rules/')).map(({ id }) => id)));
	}
	`,
		);
	}

	async function deleteRulesDuringDev(page: Page, siteRoot: string, origin: string) {
		await page.goto(`${origin}/ja/`);
		await expect(
			page.locator('#starlight__sidebar').getByRole('link', { name: 'Nested retired' }),
		).toHaveCount(0);
		// Leave the page so Vite's reload cannot race the next navigation.
		await page.goto('about:blank');
		await rm(join(siteRoot, rulesDirectory), { recursive: true });
		await expect
			.poll(async () => (await page.request.get(`${origin}/folder-state.json`)).json())
			.toEqual([]);
	}

	async function expectDeletedRules(page: Page, sectionLabel: string) {
		const sidebar = page.locator('#starlight__sidebar');
		const group = deletedGroup(page);
		await expect(sidebar.getByText('削除されたページ', { exact: true })).toHaveCount(1);
		await expect(group).toBeVisible();
		await expect(group.locator('details')).toHaveCount(0);
		await expect(group.getByRole('link')).toHaveCount(3);
		await expect(sidebar.locator('a[href*="/diff/deleted/"]')).toHaveCount(3);
		await expect(
			group.getByRole('link', { name: '開発ルール developer/rules/ (削除)', exact: true }),
		).toBeVisible();
		await expect(
			group.getByRole('link', { name: 'ルール一覧 developer/rules/ (削除)', exact: true }),
		).toBeVisible();
		const retired = group.getByRole('link', {
			name: 'Nested retired developer/rules/nested/ (削除)',
			exact: true,
		});
		await expect(retired).toBeVisible();
		await expect(sidebar.locator('summary').getByText(sectionLabel, { exact: true })).toBeHidden();
		await expect(
			sidebar.locator('summary').getByText(/^(ja|src|content|docs|nested)$/),
		).toHaveCount(0);
		return retired;
	}

	async function expectDefaultDeveloperGroupOrder(page: Page) {
		const developer = page.locator('#starlight__sidebar ul.top-level > li > details').filter({
			has: page.locator(':scope > summary').getByText('developer', { exact: true }),
		});
		const groups = await developer
			.locator(':scope > ul > li > details > summary')
			.allTextContents();
		expect(groups.map((label) => label.trim())).toEqual(['design', 'specs']);
	}

	async function expectNestedArchive(page: Page, retired: Locator) {
		const response = page.waitForResponse((response) => response.url().includes('/diff/deleted/'));
		await retired.click();
		expect((await response).status()).toBe(200);
		await expect(page.locator('main h1')).toHaveText('Nested retired');
		await expect(page.locator('main .sl-markdown-content')).toContainText('Archived nested body.');
		await expect(retired).toHaveAttribute('aria-current', 'page');
	}

	test(
		'lists deleted directories separately from the default sidebar tree after a build',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory);
			await rm(join(fixture.siteRoot, rulesDirectory), { recursive: true });
			const origin = await startBuiltPreview(fixture);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRules(page, 'rules');
			await expectDefaultDeveloperGroupOrder(page);
			await expectNestedArchive(page, retired);
		},
	);

	test(
		'lists deleted directories separately from the default sidebar tree after a live deletion',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory);
			const origin = await fixture.dev();
			await deleteRulesDuringDev(page, fixture.siteRoot, origin);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRules(page, 'rules');
			await expectDefaultDeveloperGroupOrder(page);
			await expectNestedArchive(page, retired);
		},
	);

	test(
		'lists deleted directories separately from the configured sidebar tree after a build',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory, { sidebar: configuredSidebar });
			await rm(join(fixture.siteRoot, rulesDirectory), { recursive: true });
			const origin = await startBuiltPreview(fixture);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRules(page, 'Custom rules');
			await expectNestedArchive(page, retired);
		},
	);

	test(
		'lists deleted directories separately from the configured sidebar tree after a live deletion',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory, { sidebar: configuredSidebar });
			const origin = await fixture.dev();
			await deleteRulesDuringDev(page, fixture.siteRoot, origin);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRules(page, 'Custom rules');
			await expectNestedArchive(page, retired);
		},
	);

	for (const { mode, start } of fixtureModes) {
		test(
			`preserves a custom-slug link and opens its archive separately (${mode})`,
			sidebarTags,
			async ({ diffFixture, page }) => {
				const source = `${rulesDirectory}/retired-custom.mdx`;
				const fixture = await diffFixture(
					(root) =>
						write(
							root,
							source,
							document(
								'title: Retired custom page\nslug: ja/retired-custom-route',
								'Historical custom route body.',
							),
						),
					{
						defaultVisible: false,
						sidebar: [
							{
								label: 'Archived pages',
								items: [{ label: 'Retired custom page', link: '/retired-custom-route/' }],
							},
						],
					},
				);
				await fixture.git('rm', `docs/${source}`);
				const origin = await start(fixture);

				await test.step('Given the original link remains in its configured group with diff off', async () => {
					await page.goto(`${origin}/ja/developer/rules/`);
					const original = page
						.locator('#starlight__sidebar details')
						.filter({
							has: page.getByText('Archived pages', { exact: true }),
						})
						.getByRole('link', { name: 'Retired custom page', exact: true });
					await expect(original).toBeVisible();
					await expect(original).toHaveAttribute('href', '/ja/retired-custom-route/');
				});
				await test.step('When the reader turns diff on', () => showArchives(page));
				await test.step('Then the only archive link opens the historical custom route body', async () => {
					const archivedLink = deletedGroup(page).getByRole('link');
					await expect(page.locator('#starlight__sidebar a[href*="/diff/deleted/"]')).toHaveCount(
						1,
					);
					await expect(
						archivedLink.getByText('Retired custom page', { exact: true }),
					).toBeVisible();
					await expect(archivedLink).toHaveAccessibleName(
						'Retired custom page developer/rules/ (削除)',
					);
					await archivedLink.click();
					await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
					await expect(page.locator('main h1')).toHaveText('Retired custom page');
					await expect(page.locator('main .sl-markdown-content')).toContainText(
						'Historical custom route body.',
					);
				});
			},
		);
	}

	for (const { mode, start } of fixtureModes) {
		test(
			`keeps a top-level shortcut and separates archives from manual groups (${mode})`,
			sidebarTags,
			async ({ diffFixture, page }) => {
				const guide = `${sources}/guides/start.md`;
				const shortcut = `${sources}/guides/setup/overview.md`;
				const removed = `${sources}/guides/setup/legacy.md`;
				const fixture =
					await test.step('Given a manual guide group and a separate setup shortcut', () =>
						diffFixture(
							async (root) => {
								await write(root, guide, document('title: Getting started', 'Start here.'));
								await write(root, shortcut, document('title: Setup overview', 'Setup overview.'));
								await write(
									root,
									removed,
									document('title: Old setup', 'Archived setup instructions.'),
								);
							},
							{
								defaultVisible: false,
								sidebar: [
									{ label: 'Setup shortcut', link: '/guides/setup/overview/' },
									{
										label: 'Guides',
										items: [{ label: 'Getting started', link: '/guides/start/' }],
									},
								],
							},
						));

				await test.step('When the old setup document is deleted', async () => {
					await fixture.git('rm', `docs/${removed}`);
					const origin = await start(fixture);
					const response = await page.goto(`${origin}/ja/`);
					expect(response?.status()).toBe(200);
				});

				await test.step('Then the shortcut stays at the top level and the guide stays in its group', async () => {
					const sidebar = page.locator('#starlight__sidebar');
					const topLevel = sidebar.locator('ul.top-level > li > a');
					const liveShortcut = topLevel.filter({ hasText: 'Setup shortcut' });
					await expect(liveShortcut).toHaveText('Setup shortcut');
					await expect(liveShortcut).toBeVisible();
					await expect(liveShortcut).toHaveAttribute('href', '/ja/guides/setup/overview/');
					await expect(liveShortcut).not.toHaveAttribute('data-starlight-diff');

					const guides = sidebar.locator('details').filter({
						has: page.locator('summary').getByText('Guides', { exact: true }),
					});
					await expect(guides.getByRole('link')).toHaveText('Getting started');
				});
				await test.step('When the reader turns diff on', () => showArchives(page));
				await test.step('Then the archive opens separately from the guide and shortcut', async () => {
					const archive = deletedGroup(page).getByRole('link');
					await expect(archive.getByText('Old setup', { exact: true })).toBeVisible();
					await expect(archive).toHaveAccessibleName('Old setup guides/setup/ (削除)');
					await expect(page.locator('#starlight__sidebar a[href*="/diff/deleted/"]')).toHaveCount(
						1,
					);
					await archive.click();
					await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
					await expect(page.locator('main h1')).toHaveText('Old setup');
					await expect(page.locator('main .sl-markdown-content')).toHaveText(
						'Archived setup instructions.',
						{ useInnerText: true },
					);
				});
			},
		);
	}
});

test.describe('archive selection', () => {
	for (const { mode, start } of fixtureModes) {
		test(`keeps only selected archives when the entire original directory is gone (${mode})`, {
			tag: ['@004-FR-002', '@005-FR-002', '@002-FR-001'],
		}, async ({ diffFixture, page }) => {
			const docsDir = 'manual';
			const includedPath = `${docsDir}/guide.mdx`;
			const excludedPath = `${docsDir}/internal/private.md`;
			const fixture = await diffFixture(
				async (root) => {
					await write(root, includedPath, document('title: Archived guide', 'Guide archive.'));
					await write(root, excludedPath, document('title: Private note', 'Private archive.'));
				},
				{ externalDocs: { docsDir, docsPattern: ['**/*.{md,mdx}', '!internal/**'] } },
			);

			await rm(join(fixture.siteRoot, docsDir), { recursive: true });
			const origin = await start(fixture);
			const archive = (path: string) =>
				`${origin}/diff/deleted/${Buffer.from(path).toString('base64url')}/`;
			expect((await page.goto(archive(includedPath)))?.status()).toBe(200);
			await expect(page.locator('main h1')).toHaveText('Archived guide');
			await expect(page.locator('main .sl-markdown-content')).toHaveText('Guide archive.', {
				useInnerText: true,
			});
			const sidebar = page.locator('#starlight__sidebar');
			await expect(sidebar.locator('a[href*="/diff/deleted/"]')).toHaveCount(1);
			const link = deletedGroup(page).getByRole('link');
			await expect(link.getByText('Archived guide', { exact: true })).toBeVisible();
			await expect(link).toHaveAccessibleName('Archived guide ./ (Deleted)');
			expect((await page.request.get(archive(excludedPath))).status()).toBe(404);
		});

		test(`keeps an existing original out of deleted archives after tracking is removed (${mode})`, {
			tag: '@005-FR-005',
		}, async ({ diffFixture, page }) => {
			const path = `${sources}/ignored-original.md`;
			const fixture = await diffFixture((root) =>
				write(root, path, document('title: Ignored original', 'Still present.')),
			);
			await fixture.git('rm', '--cached', `docs/${path}`);
			await write(fixture.siteRoot, '.gitignore', `/${path}\n`);
			const origin = await start(fixture);

			expect((await page.goto(`${origin}/ja/ignored-original/`))?.status()).toBe(200);
			await expect(page.locator('main .sl-markdown-content')).toHaveText('Still present.');
			await expect(
				page
					.locator('#starlight__sidebar a[data-starlight-diff="deleted"]')
					.filter({ hasText: 'Ignored original' }),
			).toHaveCount(0);
			const id = Buffer.from(path).toString('base64url');
			expect((await page.request.get(`${origin}/ja/diff/deleted/${id}/`)).status()).toBe(404);
		});
	}
});

test.describe('former routes', () => {
	const docs = 'src/content/docs';
	const unprefixedDefaultLocale = {
		defaultLocale: 'ja',
		locales: ['ja', 'en'],
		routing: { prefixDefaultLocale: false },
	} satisfies DiffFixtureOptions['astroI18n'];

	async function writeDocument(root: string, path: string, frontmatter: string, body: string) {
		await write(root, join(docs, path), document(frontmatter, `\n${body}`));
	}

	async function expectArchive(
		page: Page,
		link: Locator,
		href: RegExp,
		title: string,
		body: string,
	) {
		await expect(link).toHaveAttribute('data-starlight-diff', 'deleted');
		await expect(link.getByText(title, { exact: true })).toBeVisible();
		await expect(link).toHaveAttribute('href', href);
		await link.click();
		await expect(page).toHaveURL((url) => href.test(url.pathname));
		await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(title);
		await expect(page.getByRole('main').getByText(body, { exact: true })).toBeVisible();
	}

	const archives = [
		{
			name: 'keeps the original link for a filename with spaces and uppercase',
			source: 'ja/guides/Old Guide.md',
			frontmatter: 'title: Historical guide',
			oldLink: '/guides/old-guide/',
			originalHref: '/handbook/ja/guides/old-guide.html',
			currentSource: 'ja/guides/overview.md',
			home: '/handbook/ja/guides/overview.html',
			archive: /^\/handbook\/ja\/diff\/deleted\/[^/]+\.html$/,
			options: { base: '/handbook', buildFormat: 'file' },
		},
		{
			name: 'keeps the canonical link for a nested index document',
			source: 'ja/guides/index/index.md',
			frontmatter: 'title: Historical guide',
			oldLink: '/guides/',
			originalHref: '/ja/guides/',
			currentSource: 'ja/guides/overview.md',
			home: '/ja/guides/overview/',
			archive: /^\/ja\/diff\/deleted\/[^/]+\/$/,
			options: {},
		},
		{
			name: 'keeps the root link after the default locale index document is deleted',
			source: 'index.md',
			frontmatter: 'title: Historical guide',
			oldLink: '/',
			originalHref: '/',
			currentSource: 'guides/overview.md',
			home: '/guides/overview/',
			archive: /^\/diff\/deleted\/[^/]+\/$/,
			options: { astroI18n: unprefixedDefaultLocale },
		},
		{
			name: 'keeps an encoded link to an explicit slug containing a space',
			source: 'ja/guides/renamed.md',
			frontmatter: 'title: Historical guide\nslug: "Guide Name"',
			oldLink: '/Guide%20Name/',
			originalHref: '/Guide%20Name/',
			currentSource: 'guides/overview.md',
			home: '/guides/overview/',
			archive: /^\/diff\/deleted\/[^/]+\/$/,
			options: { astroI18n: unprefixedDefaultLocale },
		},
		{
			name: 'keeps the original link to a slug ending in .html in a file-format build',
			source: 'ja/guides/renamed.md',
			frontmatter: 'title: Historical guide\nslug: "ja/guide.html"',
			oldLink: '/guide.html.html',
			originalHref: '/ja/guide.html.html',
			currentSource: 'ja/guides/overview.md',
			home: '/ja/guides/overview.html',
			archive: /^\/ja\/diff\/deleted\/[^/]+\.html$/,
			options: { buildFormat: 'file' },
		},
	] satisfies {
		name: string;
		source: string;
		frontmatter: string;
		oldLink: string;
		originalHref: string;
		currentSource: string;
		home: string;
		archive: RegExp;
		options: DiffFixtureOptions;
	}[];

	for (const {
		name,
		source,
		frontmatter,
		oldLink,
		originalHref,
		currentSource,
		home,
		archive,
		options,
	} of archives) {
		test(name, sidebarTags, async ({ diffFixture, page }) => {
			const fixture =
				await test.step('Given a tracked guide and an explicitly configured link', () =>
					diffFixture(
						async (root) => {
							await writeDocument(root, source, frontmatter, 'The original guide.');
							await writeDocument(
								root,
								currentSource,
								'title: Surviving guide',
								'The current guide.',
							);
						},
						{
							...options,
							defaultVisible: false,
							sidebar: [
								{ label: 'Original links', items: [{ label: 'Old link label', link: oldLink }] },
								{ label: 'Guide tree', items: [{ autogenerate: { directory: 'guides' } }] },
							],
						},
					));

			await test.step('When the guide is deleted and the rebuilt site opens', async () => {
				await fixture.git('rm', `docs/${docs}/${source}`);
				const origin = await startBuiltPreview(fixture);
				expect((await page.goto(`${origin}${home}`))?.status()).toBe(200);
			});

			await test.step('Then the original group retains its label and URL with diff off', async () => {
				const group = page.locator('#starlight__sidebar details').filter({
					has: page.getByText('Original links', { exact: true }),
				});
				const original = group.getByRole('link');
				await expect(original).toHaveText('Old link label');
				await expect(original).toHaveAttribute('href', originalHref);
			});
			await test.step('When the reader turns diff on', () => showArchives(page));
			await test.step('Then the last group opens the historical title and body', async () => {
				await expectArchive(
					page,
					deletedGroup(page).getByRole('link'),
					archive,
					'Historical guide',
					'The original guide.',
				);
			});
		});
	}

	test(
		'builds the archive under the locale configured by Astro i18n',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const source = 'ja/guides/retired.md';
			const fixture =
				await test.step('Given a Japanese guide and a locale configured in Astro', () =>
					diffFixture(
						(root) =>
							writeDocument(root, source, 'title: Retired guide', 'The retired guide body.'),
						{
							astroI18n: {
								defaultLocale: 'ja',
								locales: ['ja'],
								routing: { prefixDefaultLocale: true },
							},
						},
					));

			await test.step('When the guide is deleted and the rebuilt Japanese site opens', async () => {
				await fixture.git('rm', `docs/${docs}/${source}`);
				const origin = await startBuiltPreview(fixture);
				expect((await page.goto(`${origin}/ja/`))?.status()).toBe(200);
			});

			await test.step('Then the Japanese sidebar opens the archive with the same locale prefix', async () => {
				const link = page
					.locator('#starlight__sidebar')
					.getByRole('link', { name: /Retired guide/ });
				await expectArchive(
					page,
					link,
					/^\/ja\/diff\/deleted\/[^/]+\/$/,
					'Retired guide',
					'The retired guide body.',
				);
			});
		},
	);

	test(
		'renders a built archive when Astro normalizes the locale URL',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const locale = 'cafe\u0301';
			const source = 'ja/guides/retired.md';
			const fixture = await diffFixture(
				(root) =>
					writeDocument(
						root,
						source,
						`title: Retired guide\nslug: "${locale}/retired"`,
						'The retired guide body.',
					),
				{
					starlightLocales: {
						ja: { label: '日本語', lang: 'ja' },
						[locale]: { label: 'Français', lang: 'fr' },
					},
				},
			);

			await fixture.git('rm', `docs/${docs}/${source}`);
			const origin = await startBuiltPreview(fixture);
			const id = Buffer.from(`${docs}/${source}`).toString('base64url');
			const pathname = `/${encodeURIComponent(locale.normalize('NFC'))}/diff/deleted/${id}/`;

			expect((await page.goto(`${origin}${pathname}`))?.status()).toBe(200);
			await expect(page.getByRole('main').getByText('The retired guide body.')).toBeVisible();
		},
	);

	test(
		'keeps a numeric slug and opens its unprefixed archive during development',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const source = 'guides/reference.md';
			const { fixture, origin } =
				await test.step('Given an available numeric slug in the default root locale', async () => {
					const fixture = await diffFixture(
						async (root) => {
							await writeDocument(root, 'index.md', 'title: Home', 'The default home page.');
							await writeDocument(
								root,
								source,
								'title: Numeric reference\nslug: 123',
								'The historical reference.',
							);
						},
						{
							astroI18n: unprefixedDefaultLocale,
							defaultVisible: false,
							sidebar: [{ label: 'Numbered document', link: '/123/' }],
						},
					);
					const origin = await fixture.dev();
					expect((await openLivePage(page, `${origin}/123/`))?.status()).toBe(200);
					await expect(page.getByRole('main').getByText('The historical reference.')).toBeVisible();
					return { fixture, origin };
				});

			await test.step('When the original route disappears after the guide is deleted', async () => {
				await fixture.git('rm', `docs/${docs}/${source}`);
				await expect
					.poll(async () => (await page.request.get(`${origin}/123/`)).status())
					.toBe(404);
				await expect(page.getByRole('heading', { name: '404', exact: true })).toBeVisible();
				expect((await page.goto(`${origin}/`))?.status()).toBe(200);
			});

			await test.step('Then the original sidebar position keeps the numeric URL', async () => {
				const link = page.locator('#starlight__sidebar ul.top-level > li:first-child > a');
				await expect(link).toHaveText('Numbered document');
				await expect(link).toHaveAttribute('href', '/123/');
			});
			await test.step('When the reader turns diff on', () => showArchives(page));
			await test.step('Then the archive opens at the root locale', async () => {
				await expectArchive(
					page,
					deletedGroup(page).getByRole('link'),
					/^\/diff\/deleted\/[^/]+\/$/,
					'Numeric reference',
					'The historical reference.',
				);
			});
		},
	);

	test(
		'keeps a live fallback link and adds the deleted translation separately',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const source = 'en/guides/handbook.md';
			const fixture = await test.step('Given a manual link to a separately translated guide', () =>
				diffFixture(
					async (root) => {
						await writeDocument(
							root,
							'ja/guides/handbook.md',
							'title: Original handbook',
							'The current fallback body.',
						);
						await writeDocument(
							root,
							source,
							'title: Translated handbook',
							'The deleted translation body.',
						);
					},
					{
						language: 'ja-en',
						defaultVisible: false,
						sidebar: [
							{
								label: 'Original links',
								items: [{ label: 'Handbook link', link: '/guides/handbook/' }],
							},
							{ label: 'Guide tree', items: [{ autogenerate: { directory: 'guides' } }] },
						],
					},
				));

			await test.step('When only the English translation is deleted and the rebuilt site opens', async () => {
				await fixture.git('rm', `docs/${docs}/${source}`);
				const origin = await startBuiltPreview(fixture);
				expect((await page.goto(`${origin}/en/`))?.status()).toBe(200);
			});

			await test.step('Then the original link opens the fallback body', async () => {
				const sidebar = page.locator('#starlight__sidebar');
				const original = sidebar
					.locator('details')
					.filter({ has: page.getByText('Original links', { exact: true }) })
					.getByRole('link');
				await expect(original).toHaveAttribute('href', '/en/guides/handbook/');
				await expect(original).toHaveText('Handbook link');
				await original.click();
				await expect(page).toHaveURL(/\/en\/guides\/handbook\/$/);
				await expect(page.getByRole('main').getByText('The current fallback body.')).toBeVisible();
			});
			await test.step('When the reader turns diff on', () => showArchives(page));
			await test.step('Then the English archive opens from Deleted pages', async () => {
				const group = deletedGroup(page);
				await expect(group.locator('summary')).toHaveText('Deleted pages');
				const archive = group.getByRole('link', { name: 'Translated handbook guides/ (Deleted)' });
				await expectArchive(
					page,
					archive,
					/^\/en\/diff\/deleted\/[^/]+\/$/,
					'Translated handbook',
					'The deleted translation body.',
				);
			});
		},
	);
});

test.describe('archive browsing', () => {
	for (const { mode, start } of fixtureModes) {
		test(`distinguishes same-title archives by their wrapped source directories on mobile (${mode})`, {
			tag: ['@002-FR-001', '@002-NFR-001'],
		}, async ({ diffFixture, page }) => {
			const directory =
				'guides/installation/verylongdirectorynamewithoutbreaksfornarrowviewports/setup/';
			const rootFile = `${sources}/retired.md`;
			const deepFile = `${sources}/${directory}retired.md`;
			const englishFile = 'src/content/docs/en/retired.md';
			await test.step('Given two Japanese archives with the same title and one English archive', async () => {
				const fixture = await diffFixture(
					async (root) => {
						await write(root, rootFile, document('title: Old setup', 'Archived introduction.'));
						await write(
							root,
							deepFile,
							document('title: Old setup\nslug: ja/setup-legacy', 'Archived details.'),
						);
						await write(root, englishFile, document('title: English setup', 'English version.'));
					},
					{ language: 'ja-en' },
				);
				await fixture.git('rm', `docs/${rootFile}`, `docs/${deepFile}`, `docs/${englishFile}`);
				await write(
					fixture.siteRoot,
					`${rulesDirectory}/new.md`,
					document('title: Current setup', 'Current instructions.'),
				);
				const origin = await start(fixture);
				await page.setViewportSize({ width: 320, height: 720 });
				await page.goto(`${origin}/ja/`);
			});
			const menu = page.getByRole('button', { name: 'メニュー', exact: true });
			const sidebar = page.locator('#starlight__sidebar');
			const group = deletedGroup(page);
			const home = group.getByRole('link', { name: 'Old setup ./ (削除)', exact: true });
			const deep = group.getByRole('link', { name: `Old setup ${directory} (削除)`, exact: true });
			await test.step('When the reader opens the Japanese sidebar', () => menu.click());
			await test.step('Then only the two Japanese links appear, with smaller paths below the titles', async () => {
				await expect(sidebar.getByText('削除されたページ', { exact: true })).toHaveCount(1);
				await expect(group.getByRole('link')).toHaveCount(2);
				await expect(home.getByText('./', { exact: true })).toBeVisible();
				const normal = sidebar.getByText('Current setup', { exact: true });
				const title = deep.getByText('Old setup', { exact: true });
				const path = deep.getByText(directory, { exact: true });
				await expect(title).toBeVisible();
				await expect(path).toBeVisible();
				const fontSize = (node: Element) => Number.parseFloat(getComputedStyle(node).fontSize);
				expect(await title.evaluate(fontSize)).toBe(await normal.evaluate(fontSize));
				expect(await path.evaluate(fontSize)).toBeLessThan(await title.evaluate(fontSize));
				const titleBottom = await title.evaluate((node) => node.getBoundingClientRect().bottom);
				const layout = await path.evaluate((node) => {
					const range = window.document.createRange();
					range.selectNodeContents(node);
					const lines = Array.from(range.getClientRects());
					return {
						top: node.getBoundingClientRect().top,
						lineCount: lines.length,
						right: Math.max(...lines.map((line) => line.right)),
					};
				});
				expect(layout.top).toBeGreaterThanOrEqual(titleBottom);
				expect(layout.lineCount).toBeGreaterThan(1);
				expect(layout.right).toBeLessThanOrEqual(320);
				expect(await sidebar.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(320);
			});
			const body = page.locator('main .sl-markdown-content');
			await test.step('When the reader follows the link marked ./', () => home.click());
			await test.step('Then the top-level archive opens', async () => {
				await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
				await expect(body).toHaveText('Archived introduction.', { useInnerText: true });
			});
			await test.step('When the reader follows the link with the long path', async () => {
				await menu.click();
				await deep.click();
			});
			await test.step('Then the nested archive opens', async () => {
				await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
				await expect(body).toHaveText('Archived details.', { useInnerText: true });
			});
		});

		test(
			`keeps pagination between current pages when an archive is listed (${mode})`,
			sidebarTags,
			async ({ diffFixture, page }) => {
				const source = `${sources}/retired.md`;
				await test.step('Given two current pages and a deleted guide', async () => {
					const fixture = await diffFixture(
						(root) => write(root, source, document('title: Retired', 'Old body.')),
						{
							sidebar: [
								{ label: 'Home', link: '/' },
								{ label: 'Rules', link: '/developer/rules/' },
							],
						},
					);
					await fixture.git('rm', `docs/${source}`);
					const origin = await start(fixture);
					await page.goto(`${origin}/ja/`);
					await expect(deletedGroup(page).getByRole('link', { name: /Retired/ })).toBeVisible();
				});
				const next = page.locator('a[rel="next"]');
				await test.step('When the reader follows the next page link', () => next.click());
				await test.step('Then the last current page has no next link to the archive', async () => {
					await expect(page).toHaveURL(/\/ja\/developer\/rules\/$/);
					await expect(page.locator('main h1')).toHaveText('ルール一覧');
					await expect(next).toHaveCount(0);
				});
				await test.step('When the reader follows the previous page link', () =>
					page.locator('a[rel="prev"]').click());
				await test.step('Then the home page opens again', async () => {
					await expect(page).toHaveURL(/\/ja\/$/);
					await expect(page.locator('main h1')).toHaveText('ホーム');
				});
			},
		);
	}
});
