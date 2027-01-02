import { expect, test } from '../diff-fixture';
import { document, sources, write } from '../document-fixture';

async function buildAndPreview(fixture: {
	build: () => Promise<{ code: number; stdout: string; stderr: string }>;
	preview: () => Promise<string>;
}) {
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	return fixture.preview();
}

const orderedList = `${sources}/ordered-list.md`;
const frontmatter = 'title: Ordered list';

test('preserves an added list item value when toggling diffs on a patched response', {
	tag: ['@001-01-FR-001', '@001-01-FR-005', '@003-FR-003'],
}, async ({ diffFixture, page }) => {
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const items = page.locator('main .sl-markdown-content ol > li');
	const added = items.filter({ hasText: 'Added item' });
	async function expectItems(borderWidth: string) {
		await expect(items).toHaveText(['Existing item', 'Added item']);
		await expect(items.first()).toHaveCSS('border-left-width', '0px');
		await expect(added).toBeVisible();
		await expect(added).toHaveAttribute('value', '12');
		await expect(added).toHaveCSS('border-left-width', borderWidth);
	}

	await test.step('Given the built page assigns the added item an explicit value of 12', async () => {
		const fixture = await diffFixture((root) =>
			write(root, orderedList, document(frontmatter, '1. Existing item')),
		);
		await write(
			fixture.siteRoot,
			orderedList,
			document(frontmatter, '1. Existing item\n2. Added item'),
		);
		const origin = await buildAndPreview(fixture);
		// Markdown does not set li.value. Simulate a renderer that does before scripts run.
		await page.route('**/ja/ordered-list/', async (route) => {
			const response = await route.fetch();
			const html = await response.text();
			const addedItem = /<li\b([^>]*)>Added item<\/li>/g;
			expect([...html.matchAll(addedItem)]).toHaveLength(1);
			await route.fulfill({
				response,
				body: html.replace(addedItem, '<li value="12"$1>Added item</li>'),
			});
		});
		await page.goto(`${origin}/ja/ordered-list/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expectItems('2px');
	});

	await test.step('When diffs are turned off', () => toggle.click());
	await test.step('Then the number stays and the decoration disappears', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expectItems('0px');
	});
	await test.step('When diffs are turned on again', () => toggle.click());
	await test.step('Then the same numbered item is highlighted again', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expectItems('2px');
	});
});

const linkedItem = '[Existing item](/ja/developer/rules/)';
const startChange = {
	before: `1. ${linkedItem}`,
	after: `4. ${linkedItem}`,
	oldStart: 1,
	oldItems: ['Existing item'],
	currentItems: ['Existing item'],
};
const listChanges = [
	{ name: 'ordered-list start changes in build', start: buildAndPreview, ...startChange },
	{
		name: 'ordered-list start changes in dev',
		start: (fixture: { dev: () => Promise<string> }) => fixture.dev(),
		...startChange,
	},
	{
		name: 'a deletion and a continuation in one list',
		start: buildAndPreview,
		before: `4. ${linkedItem}\n5. Last item\n6. Removed item`,
		after: `4. ${linkedItem}\n   More details\n5. Last item`,
		oldStart: 4,
		oldItems: ['Existing item', 'Last item', 'Removed item'],
		currentItems: ['Existing item More details', 'Last item'],
	},
];

for (const { name, start, before, after, oldStart, oldItems, currentItems } of listChanges) {
	test(`shows separate lists for ${name} and keeps current numbering and links`, {
		tag: ['@001-01-FR-005', '@001-01-FR-006', '@003-FR-003'],
	}, async ({ diffFixture, page }) => {
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const body = page.locator('main .sl-markdown-content');
		const lists = body.locator('ol:visible');
		const current = lists.last();
		async function expectCurrentList() {
			await expect(current).toHaveAttribute('start', '4');
			await expect(current.locator('li:visible')).toHaveText(currentItems);
			await expect(current.locator('li[value]')).toHaveCount(0);
			const link = current.getByRole('link', { name: 'Existing item', exact: true });
			await expect(link).toBeVisible();
			await expect(link).toHaveAttribute('href', '/ja/developer/rules/');
		}
		async function expectBothLists() {
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
			await expect(lists).toHaveCount(2);
			await expect(lists.first()).toHaveJSProperty('start', oldStart);
			await expect(lists.first().locator('li:visible')).toHaveText(oldItems);
			await expect(lists.first().getByRole('link')).toHaveCount(0);
			await expect(body).not.toContainText('→');
			await expect(body.locator('.starlight-diff-removed')).toHaveCSS(
				'text-decoration-line',
				'line-through',
			);
			await expect(body.locator('.starlight-diff-added')).toHaveCSS('border-left-width', '2px');
			await expectCurrentList();
		}

		await test.step('Given both versions are visible with their original numbering', async () => {
			const fixture = await diffFixture((root) =>
				write(root, orderedList, document(frontmatter, before)),
			);
			await write(fixture.siteRoot, orderedList, document(frontmatter, after));
			const origin = await start(fixture);
			await page.goto(`${origin}/ja/ordered-list/`);
			await expectBothLists();
		});
		await test.step('When diffs are turned off', () => toggle.click());
		await test.step('Then only the current list remains visible', async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			await expect(lists).toHaveCount(1);
			await expect(current).toHaveCSS('border-left-width', '0px');
			await expectCurrentList();
		});
		await test.step('When diffs are turned on again', () => toggle.click());
		await test.step('Then both lists and the current link return intact', expectBothLists);
	});
}

test('highlights only the complete new items in Starlight Steps', {
	tag: ['@001-01-FR-001', '@001-01-FR-005', '@003-FR-003'],
}, async ({ diffFixture, page }) => {
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const items = page.locator('main .sl-markdown-content ol > li:visible');
	function steps(content: string) {
		return document(
			frontmatter,
			`import { Steps } from '@astrojs/starlight/components';\n\n<Steps>\n\n${content}\n\n</Steps>`,
		);
	}
	async function expectSteps(borderWidth: string) {
		await expect(items).toHaveText(['First', 'New step More details', 'Another step', 'Last']);
		await expect(items.first()).toHaveCSS('border-left-width', '0px');
		await expect(items.nth(1)).toHaveCSS('border-left-width', borderWidth);
		await expect(items.nth(2)).toHaveCSS('border-left-width', borderWidth);
		await expect(items.last()).toHaveCSS('border-left-width', '0px');
		// Steps draws its number in the space before the item's text.
		const { textStart, markerWidth } = await items.nth(1).evaluate((item) => ({
			textStart: Number.parseFloat(getComputedStyle(item).paddingInlineStart),
			markerWidth: Number.parseFloat(getComputedStyle(item, '::before').width),
		}));
		expect(textStart).toBeGreaterThan(markerWidth);
	}

	await test.step('Given two complete steps were inserted between existing steps', async () => {
		const path = `${sources}/ordered-list.mdx`;
		const fixture = await diffFixture((root) => write(root, path, steps('1. First\n1. Last')));
		await write(
			fixture.siteRoot,
			path,
			steps('1. First\n1. New step\n   More details\n1. Another step\n1. Last'),
		);
		await page.goto(`${await buildAndPreview(fixture)}/ja/ordered-list/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expectSteps('2px');
	});
	await test.step('When diffs are turned off', () => toggle.click());
	await test.step('Then all steps remain visible without decoration', () => expectSteps('0px'));
	await test.step('When diffs are turned on again', () => toggle.click());
	await test.step('Then only the inserted steps are highlighted', () => expectSteps('2px'));
});
