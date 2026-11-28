import { expect, test } from '@playwright/test';

for (const page of [
	{ path: '/', title: 'Welcome to Starlight' },
	{ path: '/guides/example/', title: 'Example Guide' },
	{ path: '/reference/example/', title: 'Example Reference' },
]) {
	test(`renders the title and plugin message on ${page.path}`, async ({ page: browserPage }) => {
		await browserPage.goto(page.path);
		await expect(browserPage.locator('main h1').first()).toHaveText(page.title);
		await expect(browserPage.locator('main .starlight-diff-message')).toHaveText('プラグインから表示しています');
	});
}
