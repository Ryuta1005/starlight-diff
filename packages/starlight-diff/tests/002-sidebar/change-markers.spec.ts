import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

async function themeColor(page: import('@playwright/test').Page, token: string) {
	return page.evaluate((value) => {
		const probe = window.document.createElement('span');
		probe.style.color = value;
		window.document.body.append(probe);
		const color = getComputedStyle(probe).color;
		probe.remove();
		return color;
	}, token);
}

test('marks added and deleted documents in their existing sidebar section', {
	tag: ['@002-FR-001', '@002-NFR-001'],
}, async ({ diffFixture, page }) => {
	const removedPath = `${sources}/developer/rules/retired.md`;
	const untitledPath = `${sources}/developer/rules/no-title.md`;
	const modifiedPath = `${sources}/developer/rules/modified.md`;
	const fixture =
		await test.step('Given added, modified, titled-deleted, and untitled-deleted originals', async () => {
			const created = await diffFixture(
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
					await write(root, modifiedPath, document('title: Modified guide', 'Before change.'));
				},
				{ defaultVisible: false },
			);
			await created.git('rm', `docs/${removedPath}`, `docs/${untitledPath}`);
			await write(
				created.siteRoot,
				`${sources}/developer/rules/new-navigation.md`,
				document('title: New guide\nslug: ja/new-navigation-slug', 'New guide content.'),
			);
			await write(
				created.siteRoot,
				modifiedPath,
				document('title: Modified guide', 'After change.'),
			);
			const built = await created.build();
			expect(built.code, built.stdout + built.stderr).toBe(0);
			return created;
		});
	const origin = await fixture.preview();
	await test.step('When the reader opens the rules page', () =>
		page.goto(`${origin}/ja/developer/rules/`));
	const sidebar = page.locator('#starlight__sidebar');
	const section = sidebar.locator('details').filter({
		has: page.locator(':scope > summary').getByText('rules', { exact: true }),
	});
	const addedLink = section
		.locator('a[data-starlight-diff="added"]')
		.filter({ hasText: 'New guide' });
	const modifiedLink = section
		.locator('a[data-starlight-diff="modified"]')
		.filter({ hasText: 'Modified guide' });
	const deletedLink = section
		.locator('a[data-starlight-diff="deleted"]')
		.filter({ hasText: 'Retired guide: Setup' });
	await test.step('Then sidebar entries show the correct document states and labels', async () => {
		const unchanged = section.getByRole('link', { name: '開発ルール' });
		await expect(unchanged).toBeVisible();
		await expect(unchanged).not.toHaveAttribute('data-starlight-diff');
		await expect(sidebar.locator('summary').getByText(/^(追加|削除)$/)).toHaveCount(0);
		await expect(sidebar.getByRole('link', { name: 'New guide' })).toHaveCount(1);
		await expect(addedLink).toBeVisible();
		await expect(modifiedLink).toBeVisible();
		await expect(deletedLink).toBeVisible();
		await expect(
			section.getByRole('link', { name: 'ja/developer/rules/no-title.md' }),
		).toBeVisible();
		const marker = (node: Element) => getComputedStyle(node, '::before').content;
		expect(await addedLink.evaluate(marker)).toContain('U');
		expect(await modifiedLink.evaluate(marker)).toContain('M');
		expect(await deletedLink.evaluate(marker)).toContain('D');
		await expect(addedLink).toHaveCSS(
			'color',
			await themeColor(page, 'var(--sl-color-green-high)'),
		);
		await expect(modifiedLink).toHaveCSS(
			'color',
			await themeColor(page, 'var(--sl-color-orange-high, var(--sl-color-yellow-high))'),
		);
		await expect(deletedLink).toHaveCSS(
			'color',
			await themeColor(page, 'var(--sl-color-red-high)'),
		);
	});
	await test.step('When the added document is selected', () => addedLink.click());
	await test.step('Then the added document opens at its custom route', async () => {
		await expect(page).toHaveURL(/\/ja\/new-navigation-slug\/$/);
		await expect(page.locator('main .sl-markdown-content')).toContainText('New guide content.');
		await expect(addedLink).toHaveAttribute('aria-current', 'page');
	});
	await test.step('When the deleted document is selected', () => deletedLink.click());
	await test.step('Then its archived body and table of contents remain navigable', async () => {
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
});
