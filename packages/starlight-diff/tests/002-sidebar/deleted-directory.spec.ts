import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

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
	await expect(sidebar.locator('ul.top-level > li > a[data-starlight-diff="deleted"]')).toHaveCount(
		0,
	);
	await expect(sidebar.locator('summary').getByText(/^(ja|src|content|docs)$/)).toHaveCount(0);
	return retired;
}

async function expectDefaultDeveloperGroupOrder(page: Page) {
	const developer = page.locator('#starlight__sidebar ul.top-level > li > details').filter({
		has: page.locator(':scope > summary').getByText('developer', { exact: true }),
	});
	const groups = await developer.locator(':scope > ul > li > details > summary').allTextContents();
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

const fixtureModes = [
	{ mode: 'build', start: startBuiltPreview },
	{ mode: 'dev', start: (fixture: Fixture) => fixture.dev() },
] as const;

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
								{ label: 'Guides', items: [{ label: 'Getting started', link: '/guides/start/' }] },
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
