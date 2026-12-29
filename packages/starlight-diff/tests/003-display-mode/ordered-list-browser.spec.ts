import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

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
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	const addedItem = body.locator('ol > li').filter({ hasText: 'Added item' });
	await test.step('Given the added ordered-list item is opened in diff mode', async () => {
		await page.goto(`${origin}/ja/ordered-list/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(addedItem).toHaveCount(1);
		await expect(addedItem).toHaveAttribute('value', '12');
		await expect(addedItem).toBeVisible();
		await expect(addedItem).toHaveClass(/starlight-diff-added/);
	});

	await test.step('When diff mode is turned off', () => toggle.click());
	await test.step('Then the ordered-list item keeps its value in normal mode', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(addedItem).toHaveAttribute('value', '12');
		await expect(addedItem).toBeVisible();
		await expect(addedItem).not.toHaveClass(/starlight-diff-added/);
	});

	await test.step('When diff mode is turned back on', () => toggle.click());
	await test.step('Then the item value and added styling are restored', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(addedItem).toHaveAttribute('value', '12');
		await expect(addedItem).toBeVisible();
		await expect(addedItem).toHaveClass(/starlight-diff-added/);
	});
});
