import { expect, test } from '../diff-fixture.js';
import { document, sources, write } from '../document-fixture.js';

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
