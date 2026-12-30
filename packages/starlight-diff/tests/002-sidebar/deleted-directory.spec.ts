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

	async function expectDeletedRulesHierarchy(page: Page, sectionLabel: string) {
		const sidebar = page.locator('#starlight__sidebar');
		const section = sidebar.locator('details').filter({
			has: page.locator(':scope > summary').getByText(sectionLabel, { exact: true }),
		});
		await expect(section).toHaveCount(1);
		const deletedRules = section
			.locator('a[data-starlight-diff="deleted"]')
			.filter({ hasText: '開発ルール' });
		await expect(deletedRules).toHaveCount(1);
		const nested = section
			.locator('details')
			.filter({ has: page.locator('summary').getByText('nested', { exact: true }) });
		const retired = nested
			.locator('a[data-starlight-diff="deleted"]')
			.filter({ hasText: 'Nested retired' });
		await expect(retired).toHaveCount(1);
		await expect(
			sidebar.locator('ul.top-level > li > a[data-starlight-diff="deleted"]'),
		).toHaveCount(0);
		await expect(sidebar.locator('summary').getByText(/^(ja|src|content|docs)$/)).toHaveCount(0);
		return retired;
	}

	async function expectDefaultDeveloperGroupOrder(page: Page) {
		const developer = page.locator('#starlight__sidebar ul.top-level > li > details').filter({
			has: page.locator(':scope > summary').getByText('developer', { exact: true }),
		});
		const groups = await developer
			.locator(':scope > ul > li > details > summary')
			.allTextContents();
		expect(groups.map((label) => label.trim())).toEqual(['design', 'rules', 'specs']);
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
		'keeps deleted-only directories in the default sidebar hierarchy after a build',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory);
			await rm(join(fixture.siteRoot, rulesDirectory), { recursive: true });
			const origin = await startBuiltPreview(fixture);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRulesHierarchy(page, 'rules');
			await expectDefaultDeveloperGroupOrder(page);
			await expectNestedArchive(page, retired);
		},
	);

	test(
		'keeps deleted-only directories in the default sidebar hierarchy after a live deletion',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory);
			const origin = await fixture.dev();
			await deleteRulesDuringDev(page, fixture.siteRoot, origin);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRulesHierarchy(page, 'rules');
			await expectDefaultDeveloperGroupOrder(page);
			await expectNestedArchive(page, retired);
		},
	);

	test(
		'keeps deleted-only directories in the configured sidebar hierarchy after a build',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory, { sidebar: configuredSidebar });
			await rm(join(fixture.siteRoot, rulesDirectory), { recursive: true });
			const origin = await startBuiltPreview(fixture);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRulesHierarchy(page, 'Custom rules');
			await expectNestedArchive(page, retired);
		},
	);

	test(
		'keeps deleted-only directories in the configured sidebar hierarchy after a live deletion',
		sidebarTags,
		async ({ diffFixture, page }) => {
			const fixture = await diffFixture(prepareDeletedDirectory, { sidebar: configuredSidebar });
			const origin = await fixture.dev();
			await deleteRulesDuringDev(page, fixture.siteRoot, origin);

			await page.goto(`${origin}/ja/`);
			const retired = await expectDeletedRulesHierarchy(page, 'Custom rules');
			await expectNestedArchive(page, retired);
		},
	);

	for (const { mode, start } of fixtureModes) {
		test(
			`replaces a deleted custom-slug sidebar entry in place (${mode})`,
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

				await page.goto(`${origin}/ja/developer/rules/`);
				const sidebar = page.locator('#starlight__sidebar');
				const archivedGroup = sidebar.locator('details').filter({
					has: page.locator('summary').getByText('Archived pages', { exact: true }),
				});
				const archivedLink = archivedGroup.locator('a[data-starlight-diff="deleted"]');
				await expect(archivedLink).toHaveCount(1);
				await expect(archivedLink).toHaveText('Retired custom page');
				await expect(archivedGroup.locator('a[href="/ja/retired-custom-route/"]')).toHaveCount(0);
				await archivedLink.click();
				await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
				await expect(page.locator('main h1')).toHaveText('Retired custom page');
				await expect(page.locator('main .sl-markdown-content')).toContainText(
					'Historical custom route body.',
				);
			},
		);
	}

	for (const { mode, start } of fixtureModes) {
		test(
			`uses the nearest group when a top-level shortcut survives (${mode})`,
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

				await test.step('Then the shortcut stays at the top level and the archive opens from Guides', async () => {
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
					const archive = guides.locator('a[data-starlight-diff="deleted"]');
					await expect(archive).toHaveText('Old setup');
					await expect(
						sidebar.locator('ul.top-level > li > a[data-starlight-diff="deleted"]'),
					).toHaveCount(0);
					await archive.click();
					await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
					await expect(page.locator('main h1')).toHaveText('Old setup');
					await expect(page.locator('main .sl-markdown-content')).toHaveText(
						'Archived setup instructions.',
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
			await expect(page.locator('main .sl-markdown-content')).toHaveText('Guide archive.');
			const sidebar = page.locator('#starlight__sidebar');
			await expect(sidebar.locator('a[data-starlight-diff="deleted"]')).toHaveText([
				'Archived guide',
			]);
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
		await expect(link).toHaveText(title);
		await expect(link).toHaveAttribute('href', href);
		await link.click();
		await expect(page).toHaveURL((url) => href.test(url.pathname));
		await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(title);
		await expect(page.getByRole('main').getByText(body, { exact: true })).toBeVisible();
	}

	const archives = [
		{
			name: 'normalizes a filename with spaces and uppercase when replacing an old link',
			source: 'ja/guides/Old Guide.md',
			frontmatter: 'title: Historical guide',
			oldLink: '/guides/old-guide/',
			currentSource: 'ja/guides/overview.md',
			home: '/handbook/ja/guides/overview.html',
			archive: /^\/handbook\/ja\/diff\/deleted\/[^/]+\.html$/,
			options: { base: '/handbook', buildFormat: 'file' },
		},
		{
			name: 'replaces the canonical link for a nested index document',
			source: 'ja/guides/index/index.md',
			frontmatter: 'title: Historical guide',
			oldLink: '/guides/',
			currentSource: 'ja/guides/overview.md',
			home: '/ja/guides/overview/',
			archive: /^\/ja\/diff\/deleted\/[^/]+\/$/,
			options: {},
		},
		{
			name: 'replaces the root link after the default locale index document is deleted',
			source: 'index.md',
			frontmatter: 'title: Historical guide',
			oldLink: '/',
			currentSource: 'guides/overview.md',
			home: '/guides/overview/',
			archive: /^\/diff\/deleted\/[^/]+\/$/,
			options: { astroI18n: unprefixedDefaultLocale },
		},
		{
			name: 'replaces an encoded link to an explicit slug containing a space',
			source: 'ja/guides/renamed.md',
			frontmatter: 'title: Historical guide\nslug: "Guide Name"',
			oldLink: '/Guide%20Name/',
			currentSource: 'guides/overview.md',
			home: '/guides/overview/',
			archive: /^\/diff\/deleted\/[^/]+\/$/,
			options: { astroI18n: unprefixedDefaultLocale },
		},
		{
			name: 'replaces the original link to a slug ending in .html in a file-format build',
			source: 'ja/guides/renamed.md',
			frontmatter: 'title: Historical guide\nslug: "ja/guide.html"',
			oldLink: '/guide.html.html',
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

			await test.step('Then the original group links to the historical title and body', async () => {
				const group = page.locator('#starlight__sidebar details').filter({
					has: page.getByText('Original links', { exact: true }),
				});
				await expectArchive(
					page,
					group.getByRole('link'),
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
		'replaces a numeric slug with an unprefixed archive during development',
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

			await test.step('Then the original sidebar position opens the archive at the root locale', async () => {
				const link = page.locator('#starlight__sidebar ul.top-level > li:first-child > a');
				await expectArchive(
					page,
					link,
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

			await test.step('Then the original link opens the fallback body and the guide group opens the archive', async () => {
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

				const archive = sidebar
					.locator('details')
					.filter({ has: page.getByText('Guide tree', { exact: true }) })
					.getByRole('link', { name: /Translated handbook/ });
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
