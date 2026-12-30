import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import type { DiffFixtureOptions } from '../fixture-site.js';
import { openLivePage } from '../live-page.js';

const docs = 'src/content/docs';
const sidebarTag = { tag: '@002-FR-001' };
const unprefixedDefaultLocale = {
	defaultLocale: 'ja',
	locales: ['ja', 'en'],
	routing: { prefixDefaultLocale: false },
} satisfies DiffFixtureOptions['astroI18n'];

async function writeDocument(root: string, path: string, frontmatter: string, body: string) {
	const file = join(root, docs, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, `---\n${frontmatter}\n---\n\n${body}\n`);
}

async function expectArchive(page: Page, link: Locator, href: RegExp, title: string, body: string) {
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
	test(name, sidebarTag, async ({ diffFixture, page }) => {
		const fixture = await test.step('Given a tracked guide and an explicitly configured link', () =>
			diffFixture(
				async (root) => {
					await writeDocument(root, source, frontmatter, 'The original guide.');
					await writeDocument(root, currentSource, 'title: Surviving guide', 'The current guide.');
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
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			expect((await page.goto(`${await fixture.preview()}${home}`))?.status()).toBe(200);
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
	sidebarTag,
	async ({ diffFixture, page }) => {
		const source = 'ja/guides/retired.md';
		const fixture = await test.step('Given a Japanese guide and a locale configured in Astro', () =>
			diffFixture(
				(root) => writeDocument(root, source, 'title: Retired guide', 'The retired guide body.'),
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
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			expect((await page.goto(`${await fixture.preview()}/ja/`))?.status()).toBe(200);
		});

		await test.step('Then the Japanese sidebar opens the archive with the same locale prefix', async () => {
			const link = page.locator('#starlight__sidebar').getByRole('link', { name: /Retired guide/ });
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
	'replaces a numeric slug with an unprefixed archive during development',
	sidebarTag,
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
			await expect.poll(async () => (await page.request.get(`${origin}/123/`)).status()).toBe(404);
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
	sidebarTag,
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
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			expect((await page.goto(`${await fixture.preview()}/en/`))?.status()).toBe(200);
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
