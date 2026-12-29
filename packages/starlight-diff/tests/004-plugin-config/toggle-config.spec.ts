import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture.js';

const sourcePath = 'src/content/docs/ja/config-toggle.md';
const diffSelector =
	'.starlight-diff-added, .starlight-diff-removed, .starlight-diff-inline-added, .starlight-diff-inline-removed';

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

function document() {
	return '---\ntitle: Toggle configuration\n---\n\nBefore text.\n';
}

type Fixture = {
	build: () => Promise<{ code: number; stdout: string; stderr: string }>;
	preview: () => Promise<string>;
	dev: () => Promise<string>;
};

async function startBuiltSite(fixture: Fixture) {
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	return fixture.preview();
}

async function startDevSite(fixture: Fixture) {
	return fixture.dev();
}

function testInitialState(
	label: string,
	defaultVisible: unknown,
	expected: string,
	oldTextCount: number,
	diffCount: number,
	mode: string,
	start: (fixture: Fixture) => Promise<string>,
) {
	test(`uses defaultVisible=${label} on the first rendered page (${mode})`, {
		tag: '@004-FR-003',
	}, async ({ diffFixture, page }) => {
		const fixture = await diffFixture(
			async (root) => {
				await write(root, sourcePath, document());
			},
			{ defaultVisible },
		);
		await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
		const origin =
			await test.step(`Given the ${mode} site starts with the configured default`, () =>
				start(fixture));

		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const body = page.locator('main .sl-markdown-content');
		await test.step('When the changed page is opened', async () => {
			await page.goto(`${origin}/ja/config-toggle/`);
		});
		await test.step('Then the initial button and body match the configured default', async () => {
			await expect(toggle).toHaveAttribute('aria-pressed', expected);
			await expect(body).toContainText('After text.');
			await expect(body.getByText('Before', { exact: true })).toHaveCount(oldTextCount);
			await expect(body.locator(diffSelector)).toHaveCount(diffCount);
		});
	});
}

testInitialState('true', true, 'true', 1, 2, 'built', startBuiltSite);
testInitialState('true', true, 'true', 1, 2, 'dev', startDevSite);
testInitialState('false', false, 'false', 0, 0, 'built', startBuiltSite);
testInitialState('false', false, 'false', 0, 0, 'dev', startDevSite);
testInitialState('omitted', undefined, 'true', 1, 2, 'built', startBuiltSite);
testInitialState('omitted', undefined, 'true', 1, 2, 'dev', startDevSite);

for (const { saved, defaultVisible, transform } of [
	{ saved: 'off', defaultVisible: true, transform: 'none' },
	{ saved: 'on', defaultVisible: false, transform: 'matrix(1, 0, 0, 1, 16, 0)' },
]) {
	test(`shows the saved ${saved} switch position before the client controller loads`, {
		tag: ['@003-FR-002', '@003-FR-005'],
	}, async ({ diffFixture, page }) => {
		const fixture = await diffFixture(
			async (root) => {
				await write(root, sourcePath, document());
			},
			{ defaultVisible },
		);
		await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
		const result = await fixture.build();
		await page.addInitScript((value) => {
			localStorage.setItem('starlight-diff:/:body-visible', value);
		}, saved);
		await page.route('**/*.js', (route) => route.abort());
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const switchTrack = toggle.locator('.diff-toggle__switch');
		const thumb = toggle.locator('.diff-toggle__thumb');
		await test.step('Given a saved selection is present while JavaScript is blocked', async () => {
			expect(result.code, result.stdout + result.stderr).toBe(0);
		});
		await test.step('When the page is opened before the client controller loads', async () => {
			await page.goto(`${await fixture.preview()}/ja/config-toggle/`);
		});
		await test.step('Then the saved switch state is visible in the initial render', async () => {
			await expect(toggle).toBeVisible();
			await expect(toggle).toBeDisabled();
			await expect(page.locator('html')).toHaveAttribute('data-starlight-diff', saved);
			await expect(switchTrack).toBeVisible();
			await expect(switchTrack).toHaveCSS('display', 'block');
			await expect(switchTrack).toHaveCSS('width', '36px');
			await expect(switchTrack).toHaveCSS('height', '20px');
			await expect(switchTrack).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
			await expect(switchTrack).toHaveCSS('transition-duration', '0s');
			await expect(thumb).toBeVisible();
			await expect(thumb).toHaveCSS('position', 'absolute');
			await expect(thumb).toHaveCSS('width', '14px');
			await expect(thumb).toHaveCSS('height', '14px');
			await expect(thumb).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
			await expect(thumb).not.toHaveCSS('box-shadow', 'none');
			await expect(thumb).toHaveCSS('transform', transform);
			await expect(thumb).toHaveCSS('transition-duration', '0s');
		});
	});
}

test('does not register the toggle when comparison is disabled', {
	tag: ['@003-FR-001', '@004-FR-001'],
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, sourcePath, document());
		},
		{ baseBranch: null },
	);
	await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
	const result = await fixture.build();
	await test.step('Given comparison is disabled and the changed page is built', async () => {
		expect(result.code, result.stdout + result.stderr).toBe(0);
	});
	await test.step('When the changed page is opened', async () => {
		await page.goto(`${await fixture.preview()}/ja/config-toggle/`);
	});
	await test.step('Then no toggle or diff decoration appears and updated content remains', async () => {
		await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveCount(0);
		await expect(page.locator(`main .sl-markdown-content ${diffSelector}`)).toHaveCount(0);
		await expect(page.locator('main .sl-markdown-content')).toContainText('After text.');
	});
});
