import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../diff-fixture';
import { document, sources, write } from '../document-fixture';
import { openLivePage } from '../live-page';

test('marks additions in their section and opens deleted documents from a separate group', {
	tag: ['@002-FR-001', '@002-NFR-001', '@003-FR-004'],
}, async ({ diffFixture, page }) => {
	const removedPath = `${sources}/developer/rules/retired.md`;
	const untitledPath = `${sources}/developer/rules/no-title.md`;
	await test.step('Given a built site with one new guide and two removed guides, initially off', async () => {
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
	});
	const sidebar = page.locator('#starlight__sidebar');
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const section = sidebar.locator('details').filter({
		has: page.locator(':scope > summary').getByText('rules', { exact: true }),
	});
	const unchanged = section.getByRole('link', { name: '開発ルール' });
	const addedLink = section.locator('a[href="/ja/new-navigation-slug/"]');
	const deletedGroup = sidebar.locator('details').filter({
		has: page.getByText('削除されたページ', { exact: true }),
	});
	const body = page.locator('main .sl-markdown-content');
	const headings = page.locator('starlight-toc').getByRole('link', { name: 'Setup' });
	const deletedLink = deletedGroup.getByRole('link', { name: /Retired guide: Setup/ });
	const untitled = deletedGroup.getByRole('link', { name: /ja\/developer\/rules\/no-title.md/ });

	await test.step('Given the original sidebar and no accessible deletion links', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(unchanged).toBeVisible();
		await expect(unchanged).not.toHaveAttribute('data-starlight-diff');
		await expect(sidebar.locator('summary').getByText(/^(追加|削除)$/)).toHaveCount(0);
		await expect(sidebar.getByRole('link', { name: 'New guide', exact: true })).toHaveCount(1);
		await expect(deletedGroup).toBeHidden();
		await expect(sidebar.getByRole('link', { name: /Retired guide|no-title/ })).toHaveCount(0);
	});
	await test.step('When the reader turns diff on', () => toggle.click());
	await test.step('Then the new and deleted guides have distinct visual and accessible markers', async () => {
		await expect(unchanged).toBeHidden();
		await expect(addedLink).toHaveAccessibleName(/New guide.*追加/);
		await expect(deletedLink).toHaveAccessibleName('Retired guide: Setup developer/rules/ (削除)');
		await expect(untitled).toBeVisible();
		await expect(addedLink).toBeVisible();
		await expect(deletedLink).toBeVisible();

		const marker = (node: Element) => getComputedStyle(node, '::before').content;
		expect(await addedLink.evaluate(marker)).toContain('U');
		expect(await deletedLink.evaluate(marker)).toContain('D');
		expect(await addedLink.evaluate((node) => getComputedStyle(node).color)).not.toBe(
			await deletedLink.evaluate((node) => getComputedStyle(node).color),
		);
	});
	await test.step('When the reader opens the new guide', () => addedLink.click());
	await test.step('Then its custom route is current and shows the new text', async () => {
		await expect(page).toHaveURL(/\/ja\/new-navigation-slug\/$/);
		await expect(page.locator('main .sl-markdown-content')).toContainText('New guide content.');
		await expect(addedLink).toHaveAttribute('aria-current', 'page');
	});
	await test.step('When the reader opens the deleted guide', () => deletedLink.click());
	await test.step('Then its archive has static content and two distinct table of contents links', async () => {
		await expect(page).toHaveURL(/\/ja\/diff\/deleted\//);
		await expect(page.locator('main h1')).toHaveText('Retired guide: Setup');
		await expect(deletedLink).toHaveAttribute('aria-current', 'page');

		await expect(body).toContainText('Earlier instructions.');
		await expect(body.getByRole('listitem')).toHaveText('An old step.');
		await expect(body).toContainText('Old link and Old image.');
		await expect(body.locator('a, img')).toHaveCount(0);

		await expect(headings).toHaveCount(2);
	});
	await test.step('When the reader follows the second table of contents link', () =>
		headings.nth(1).click());
	await test.step('Then it targets the second heading', async () => {
		await expect(page).toHaveURL(/#section-2$/);
		await expect(body.locator('#section-2')).toHaveText('Setup');
	});
	await test.step('When the reader opens the document without a title', () => untitled.click());
	await test.step('Then the archive heading uses its source path', async () => {
		await expect(page.locator('main h1')).toHaveText('ja/developer/rules/no-title.md');
		await expect(body).toContainText('Earlier content with no title.');
	});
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
