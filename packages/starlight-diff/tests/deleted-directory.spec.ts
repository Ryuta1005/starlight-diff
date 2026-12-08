import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from './diff-fixture.js';

for (const layout of ['default', 'configured'] as const) {
	for (const mode of ['build', 'dev'] as const) {
		test(`keeps deleted-only directories in their sidebar hierarchy (${layout}, ${mode})`, async ({
			diffFixture,
			page,
		}) => {
			const fixture = await diffFixture(async (root) => {
				const path = join(root, 'src/content/docs/ja/developer/rules/nested/retired.mdx');
				await mkdir(dirname(path), { recursive: true });
				await writeFile(path, '---\ntitle: Nested retired\n---\nArchived nested body.\n');
				await mkdir(join(root, 'src/pages'), { recursive: true });
				await writeFile(
					join(root, 'src/pages/folder-state.json.ts'),
					`import { getCollection } from 'astro:content';
export async function GET() {
	return new Response(JSON.stringify((await getCollection('docs')).filter(({ id }) => id === 'ja/developer/rules' || id.startsWith('ja/developer/rules/')).map(({ id }) => id)));
}
`,
				);
				if (layout === 'configured') {
					const config = join(root, 'astro.config.mjs');
					await writeFile(
						config,
						(await readFile(config, 'utf8')).replace(
							/title: (['"])Starlight Diff\1,/,
							`title: 'Starlight Diff',
						sidebar: [
							{ label: 'Home', link: '/' },
							{ label: 'Custom rules', items: [{ autogenerate: { directory: 'developer/rules' } }] },
						],`,
						),
					);
				}
			});
			let origin = '';
			if (mode === 'dev') {
				origin = await fixture.dev();
				await page.goto(`${origin}/ja/`);
				await expect(
					page.locator('#starlight__sidebar').getByRole('link', { name: 'Nested retired' }),
				).toHaveCount(0);
			}
			await rm(join(fixture.siteRoot, 'src/content/docs/ja/developer/rules'), { recursive: true });
			if (mode === 'dev') {
				await expect
					.poll(async () => (await page.request.get(`${origin}/folder-state.json`)).json())
					.toEqual([]);
			}
			if (mode === 'build') {
				const result = await fixture.build();
				expect(result.code, result.stdout + result.stderr).toBe(0);
				origin = await fixture.preview();
			}
			await page.goto(`${origin}/ja/`);
			const sidebar = page.locator('#starlight__sidebar');
			const section = sidebar.locator('details').filter({
				has: page
					.locator(':scope > summary')
					.getByText(layout === 'default' ? 'rules' : 'Custom rules', { exact: true }),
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
			if (layout === 'default') {
				const developer = sidebar.locator('ul.top-level > li > details').filter({
					has: page.locator(':scope > summary').getByText('developer', { exact: true }),
				});
				const groups = await developer
					.locator(':scope > ul > li > details > summary')
					.allTextContents();
				expect(groups.map((label) => label.trim())).toEqual(['design', 'rules', 'specs']);
			}
			const response = page.waitForResponse((response) =>
				response.url().includes('/diff/deleted/'),
			);
			await retired.click();
			expect((await response).status()).toBe(200);
			await expect(page.locator('main h1')).toHaveText('Nested retired');
			await expect(page.locator('main .sl-markdown-content')).toContainText(
				'Archived nested body.',
			);
			await expect(retired).toHaveAttribute('aria-current', 'page');
		});
	}
}

for (const mode of ['build', 'dev'] as const) {
	test(`replaces a deleted custom-slug sidebar entry in place (${mode})`, async ({
		diffFixture,
		page,
	}) => {
		const source = 'src/content/docs/ja/developer/rules/retired-custom.mdx';
		const fixture = await diffFixture(async (root) => {
			const path = join(root, source);
			await mkdir(dirname(path), { recursive: true });
			await writeFile(
				path,
				'---\ntitle: Retired custom page\nslug: ja/retired-custom-route\n---\nHistorical custom route body.\n',
			);
			const config = join(root, 'astro.config.mjs');
			await writeFile(
				config,
				(await readFile(config, 'utf8')).replace(
					/title: (['"])Starlight Diff\1,/,
					`title: 'Starlight Diff',
					sidebar: [{ label: 'Archived pages', items: [{ label: 'Retired custom page', link: '/retired-custom-route/' }] }],`,
				),
			);
		});
		await fixture.git('rm', `docs/${source}`);

		let origin: string;
		if (mode === 'build') {
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			origin = await fixture.preview();
		} else {
			origin = await fixture.dev();
		}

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
	});
}
