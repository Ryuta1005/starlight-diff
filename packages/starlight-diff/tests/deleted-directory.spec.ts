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
				const path = join(root, 'src/content/docs/ja/rules/nested/retired.mdx');
				await mkdir(dirname(path), { recursive: true });
				await writeFile(path, '---\ntitle: Nested retired\n---\nArchived nested body.\n');
				await mkdir(join(root, 'src/pages'), { recursive: true });
				await writeFile(
					join(root, 'src/pages/folder-state.json.ts'),
					`import { getCollection } from 'astro:content';
export async function GET() {
	return new Response(JSON.stringify((await getCollection('docs')).filter(({ id }) => id === 'ja/rules' || id.startsWith('ja/rules/')).map(({ id }) => id)));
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
							{ label: 'Custom rules', items: [{ autogenerate: { directory: 'rules' } }] },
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
				).toHaveCount(1);
			}
			await rm(join(fixture.siteRoot, 'src/content/docs/ja/rules'), { recursive: true });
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
					.locator('summary')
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
				const groups = await sidebar
					.locator('ul.top-level > li > details > summary')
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
