import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';
import { openLivePage } from '../live-page.js';

test('marks added and deleted documents in their existing sidebar section', {
	tag: ['@002-FR-001', '@002-NFR-001'],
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

test.describe('draft routes', () => {
	const draftPath = `${sources}/draft-guide.md`;
	const draftUrl = '/ja/draft-guide/';
	const draftTitle = 'Draft guide';
	const draftBody = 'Instructions for the draft guide.';
	const draft = document(`title: ${draftTitle}\ndraft: true`, draftBody);
	const options = { sidebar: [{ label: draftTitle, link: '/draft-guide/' }] };

	test('marks the new draft route and opens its content during development', {
		tag: '@002-FR-001',
	}, async ({ diffFixture, page }) => {
		await test.step('Given a new draft document in a running development site', async () => {
			const fixture = await diffFixture(undefined, options);
			await write(fixture.siteRoot, draftPath, draft);
			expect((await page.goto(`${await fixture.dev()}/ja/`))?.status()).toBe(200);
		});

		const link = page.locator(`#starlight__sidebar a[href="${draftUrl}"]`);
		await test.step('When the reader follows the sidebar link marked U', async () => {
			await expect(link).toBeVisible();
			await expect(link).toHaveAttribute('data-starlight-diff', 'added');
			expect(
				await link.evaluate((element) => getComputedStyle(element, '::before').content),
			).toContain('U');
			await link.click();
		});

		await test.step('Then the current draft route displays its content', async () => {
			await expect(page).toHaveURL(/\/ja\/draft-guide\/$/);
			await expect(page.locator('main h1')).toHaveText(draftTitle);
			await expect(page.locator('main .sl-markdown-content')).toHaveText(draftBody);
		});
	});

	test('excludes the draft route from the built site and leaves its explicit link unmarked', {
		tag: '@002-FR-001',
	}, async ({ diffFixture, page }) => {
		const origin = await test.step('Given a site built with a new draft document', async () => {
			const fixture = await diffFixture(undefined, { ...options, defaultVisible: false });
			await write(fixture.siteRoot, draftPath, draft);
			const result = await fixture.build();
			expect(result.code, result.stdout + result.stderr).toBe(0);
			return fixture.preview();
		});

		const link = page.locator(`#starlight__sidebar a[href="${draftUrl}"]`);
		await test.step('When the reader opens the built site and follows the configured link', async () => {
			expect((await page.goto(`${origin}/ja/`))?.status()).toBe(200);
			await expect(link).toBeVisible();
			await expect(link).not.toHaveAttribute('data-starlight-diff');
			const [response] = await Promise.all([
				page.waitForResponse(`${origin}${draftUrl}`),
				link.click(),
			]);
			expect(response.status()).toBe(404);
		});

		await test.step('Then the destination has no draft content', async () => {
			await expect(page).toHaveURL(`${origin}${draftUrl}`);
			await expect(page.getByText(draftBody, { exact: true })).toHaveCount(0);
		});
	});
});

test.describe('translation fallback', () => {
	const originalPath = `${sources}/guide.md`;
	const translationPath = 'src/content/docs/en/guide.md';
	const englishUrl = '/en/guide/';
	const originalTitle = 'Japanese guide';
	const originalBody = 'Original Japanese instructions.';
	const addedParagraph = 'Additional Japanese instructions.';
	const translationTitle = 'English guide';
	const translationBody = 'Independent English instructions.';

	const sidebar = '#starlight__sidebar';
	const body = 'main .sl-markdown-content';
	const added = `${body} .starlight-diff-added`;

	test('keeps added and modified fallback documents in the English sidebar when diff is on', {
		tag: ['@002-FR-001', '@003-FR-004'],
	}, async ({ diffFixture, page }) => {
		const addedSource = `${sources}/new-guide.md`;
		const addedTitle = 'New Japanese guide';
		const addedBody = 'Instructions in the new Japanese guide.';
		const addedUrl = '/en/new-guide/';
		const fixture =
			await test.step('Given a modified and an added Japanese original without English translations', async () => {
				const site = await diffFixture(
					(root) => write(root, originalPath, document(`title: ${originalTitle}`, originalBody)),
					{ language: 'ja-en', defaultVisible: false },
				);
				await write(
					site.siteRoot,
					originalPath,
					document(`title: ${originalTitle}`, `${originalBody}\n\n${addedParagraph}`),
				);
				await write(site.siteRoot, addedSource, document(`title: ${addedTitle}`, addedBody));
				const result = await site.build();
				expect(result.code, result.stdout + result.stderr).toBe(0);
				return site;
			});

		const link = page.locator(`${sidebar} a[href="${englishUrl}"]`);
		const addedLink = page.locator(`${sidebar} a[href="${addedUrl}"]`);
		const toggle = page.getByRole('button', { name: 'Inline diff visibility' });

		await test.step('When the reader opens the fallback page and turns diff on', async () => {
			const response = await page.goto(`${await fixture.preview()}${englishUrl}`);
			expect(response?.status()).toBe(200);
			await expect(page.locator('main h1')).toHaveText(originalTitle);
			await expect(page.locator(body)).toContainText(addedParagraph);
			await expect(link).toBeVisible();
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			await toggle.click();
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		});

		await test.step('Then the body shows the addition and the sidebar still shows M and U', async () => {
			await expect(page.locator(added)).toHaveText(addedParagraph);
			await expect(link).toBeVisible();
			await expect(link).toHaveAttribute('data-starlight-diff', 'modified');
			expect(
				await link.evaluate((element) => getComputedStyle(element, '::before').content),
			).toContain('M');
			await expect(addedLink).toBeVisible();
			await expect(addedLink).toHaveAttribute('data-starlight-diff', 'added');
			expect(
				await addedLink.evaluate((element) => getComputedStyle(element, '::before').content),
			).toContain('U');
		});

		await test.step('When the reader follows the added guide link', async () => {
			await addedLink.click();
		});

		await test.step('Then the English fallback route displays the new Japanese original', async () => {
			await expect(page).toHaveURL(new URL(addedUrl, await fixture.preview()).href);
			await expect(page.locator('main h1')).toHaveText(addedTitle);
			await expect(page.locator(body)).toHaveText(addedBody);
		});
	});

	test('uses an independent translation until its removal makes the route show a changed fallback in dev', {
		tag: '@002-FR-001',
	}, async ({ diffFixture, page }) => {
		const site =
			await test.step('Given a changed Japanese file and an unchanged English translation', async () => {
				const fixture = await diffFixture(
					async (root) => {
						await write(root, originalPath, document(`title: ${originalTitle}`, originalBody));
						await write(
							root,
							translationPath,
							document(`title: ${translationTitle}`, translationBody),
						);
					},
					{ language: 'ja-en', defaultVisible: false },
				);
				await write(
					fixture.siteRoot,
					originalPath,
					document(`title: ${originalTitle}`, `${originalBody}\n\n${addedParagraph}`),
				);
				return fixture;
			});
		const link = page.locator(`${sidebar} a[href="${englishUrl}"]`);

		await test.step('Given the English route renders its own unchanged translation', async () => {
			const response = await openLivePage(page, `${await site.dev()}${englishUrl}`);
			expect(response?.status()).toBe(200);
			await expect(page.locator('main h1')).toHaveText(translationTitle);
			await expect(page.locator(body)).toHaveText(translationBody);
			await expect(link).toBeVisible();
			await expect(link).not.toHaveAttribute('data-starlight-diff');
		});

		await test.step('When the English source is removed while the dev server runs', async () => {
			await rm(join(site.siteRoot, translationPath));
		});

		await test.step('Then the body and sidebar status refresh to match the Japanese original', async () => {
			await expect(page.locator('main h1')).toHaveText(originalTitle);
			await expect(page.locator(body)).toContainText(addedParagraph);
			await expect(link).toBeVisible();
			await expect(link).toHaveAttribute('data-starlight-diff', 'modified');
		});
	});
});
