import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

const fixtureModes = [
	{
		mode: 'build',
		start: async (fixture: {
			build: () => Promise<{ code: number; stdout: string; stderr: string }>;
			preview: () => Promise<string>;
		}) => {
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			return fixture.preview();
		},
	},
	{ mode: 'dev', start: (fixture: { dev: () => Promise<string> }) => fixture.dev() },
] as const;

test('preserves an added list item value when toggling diffs on a patched response', {
	tag: '@003-FR-003',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(async (root) => {
		await write(
			root,
			`${sources}/ordered-list.md`,
			document('title: Ordered list', '1. Existing item'),
		);
	});
	await write(
		fixture.siteRoot,
		`${sources}/ordered-list.md`,
		document('title: Ordered list', '1. Existing item\n2. Added item'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	const addedItemPattern =
		/<li\b(?=[^>]*\bclass="[^"]*\bstarlight-diff-added\b[^"]*")[^>]*>[\s\S]*?Added item[\s\S]*?<\/li>/g;
	await page.route('**/ja/ordered-list/', async (route) => {
		const response = await route.fetch();
		const html = await response.text();
		expect([...html.matchAll(addedItemPattern)]).toHaveLength(1);

		let modifiedItems = 0;
		const patchedHtml = html.replace(addedItemPattern, (item) => {
			modifiedItems++;
			return item.replace(/<li\b/, '<li value="12"');
		});
		expect(modifiedItems).toBe(1);
		await route.fulfill({ response, body: patchedHtml });
	});
	await page.goto(`${origin}/ja/ordered-list/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	const addedItem = body.locator('ol > li').filter({ hasText: 'Added item' });
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(addedItem).toHaveCount(1);
	await expect(addedItem).toHaveAttribute('value', '12');
	await expect(addedItem).toBeVisible();
	await expect(addedItem).toHaveClass(/starlight-diff-added/);

	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	await expect(addedItem).toHaveAttribute('value', '12');
	await expect(addedItem).toBeVisible();
	await expect(addedItem).not.toHaveClass(/starlight-diff-added/);

	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await expect(addedItem).toHaveAttribute('value', '12');
	await expect(addedItem).toBeVisible();
	await expect(addedItem).toHaveClass(/starlight-diff-added/);
});

for (const { mode, start } of fixtureModes) {
	test(`shows ordered-list start changes reversibly in ${mode}`, {
		tag: '@003-FR-003',
	}, async ({ diffFixture, page }) => {
		const fixture = await diffFixture((root) =>
			write(
				root,
				`${sources}/ordered-list.md`,
				document('title: Ordered list', '1. Existing item'),
			),
		);
		await write(
			fixture.siteRoot,
			`${sources}/ordered-list.md`,
			document('title: Ordered list', '4. Existing item'),
		);
		const origin = await start(fixture);
		await page.goto(`${origin}/ja/ordered-list/`);

		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const body = page.locator('main .sl-markdown-content');
		const startChange = body.locator('.starlight-diff-list-start-change');
		const oldStart = startChange.locator('del');
		const newStart = startChange.locator('ins');
		const list = body.locator('ol');
		const item = list.locator('li');
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(oldStart).toHaveText('1 →');
		await expect(newStart).toHaveText('4');
		await expect(list).toHaveAttribute('start', '4');
		await expect(item).toHaveText(['Existing item']);

		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(startChange).toHaveCount(0);
		await expect(list).toBeVisible();
		await expect(list).toHaveAttribute('start', '4');
		await expect(item).toBeVisible();
		await expect(item).toHaveText(['Existing item']);

		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(oldStart).toBeVisible();
		await expect(oldStart).toHaveText('1 →');
		await expect(newStart).toBeVisible();
		await expect(newStart).toHaveText('4');
		await expect(list).toBeVisible();
		await expect(list).toHaveAttribute('start', '4');
	});
}
