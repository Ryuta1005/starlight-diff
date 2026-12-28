import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

test('marks added and deleted documents in their existing sidebar section', {
	tag: ['@002-FR-001', '@002-FR-002', '@002-NFR-001'],
}, async ({ diffFixture, page }) => {
	const removedPath = `${sources}/developer/rules/retired.md`;
	const untitledPath = `${sources}/developer/rules/no-title.md`;
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				removedPath,
				document(
					'title: "Retired guide: Setup"',
					'## Setup\n\nEarlier instructions.\n\n## Setup\n\n- An old step.\n\n[Old link](/old/) and ![Old image](old.png).',
				),
			);
			await write(root, untitledPath, 'Earlier content with no title.\n');
		},
		{ defaultVisible: false },
	);
	await fixture.git('rm', `docs/${removedPath}`, `docs/${untitledPath}`);
	await write(
		fixture.siteRoot,
		`${sources}/developer/rules/new-navigation.md`,
		document('title: New guide\nslug: ja/new-navigation-slug', 'New guide content.'),
	);
	const built = await fixture.build();
	expect(built.code, built.stdout + built.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.goto(`${origin}/ja/developer/rules/`);
	const sidebar = page.locator('#starlight__sidebar');
	const section = sidebar.locator('details').filter({
		has: page.locator(':scope > summary').getByText('rules', { exact: true }),
	});
	const unchanged = section.getByRole('link', { name: '開発ルール' });
	await expect(unchanged).toBeVisible();
	await expect(unchanged).not.toHaveAttribute('data-starlight-diff');
	await expect(sidebar.locator('summary').getByText(/^(追加|削除)$/)).toHaveCount(0);
	await expect(sidebar.getByRole('link', { name: 'New guide' })).toHaveCount(1);
	const addedLink = section
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'New guide' });
	const deletedLink = section
		.locator('a[data-starlight-diff="deleted"]')
		.filter({ hasText: 'Retired guide: Setup' });
	await expect(addedLink).toBeVisible();
	await expect(deletedLink).toBeVisible();
	await expect(section.getByRole('link', { name: 'ja/developer/rules/no-title.md' })).toBeVisible();
	const marker = (node: Element) => getComputedStyle(node, '::before').content;
	expect(await addedLink.evaluate(marker)).toContain('U');
	expect(await deletedLink.evaluate(marker)).toContain('D');
	expect(await addedLink.evaluate((node) => getComputedStyle(node).color)).not.toBe(
		await deletedLink.evaluate((node) => getComputedStyle(node).color),
	);
	await addedLink.click();
	await expect(page).toHaveURL(/\/ja\/new-navigation-slug\/$/);
	await expect(page.locator('main .sl-markdown-content')).toContainText('New guide content.');
	await expect(addedLink).toHaveAttribute('aria-current', 'page');
	await deletedLink.click();
	await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
	await expect(page.locator('main h1')).toHaveText('Retired guide: Setup');
	await expect(deletedLink).toHaveAttribute('aria-current', 'page');
	const body = page.locator('main .sl-markdown-content');
	await expect(body).toContainText('Earlier instructions.');
	await expect(body.getByRole('listitem')).toHaveText('An old step.');
	await expect(body).toContainText('Old link and Old image.');
	await expect(body.locator('a, img')).toHaveCount(0);
	const toc = page.locator('starlight-toc');
	const headings = toc.getByRole('link', { name: 'Setup' });
	await expect(headings).toHaveCount(2);
	await headings.nth(1).click();
	await expect(page).toHaveURL(/#section-2$/);
	await expect(body.locator('#section-2')).toHaveText('Setup');
});
