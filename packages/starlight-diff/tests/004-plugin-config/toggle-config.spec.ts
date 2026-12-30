import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture';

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

function testInitialState(
	label: string,
	defaultVisible: unknown,
	expected: { pressed: string; deletedWords: string[]; highlighted: boolean },
) {
	test(`uses defaultVisible=${label} on the first rendered page`, { tag: '@004-FR-003' }, async ({
		diffFixture,
		page,
	}) => {
		const fixture = await diffFixture(
			async (root) => {
				await write(root, sourcePath, document());
			},
			{ defaultVisible },
		);
		await write(fixture.siteRoot, sourcePath, document().replace('Before', 'After'));
		const result = await fixture.build();
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await page.goto(`${await fixture.preview()}/ja/config-toggle/`);

		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		await expect(toggle).toHaveAttribute('aria-pressed', expected.pressed);
		const body = page.locator('main .sl-markdown-content');
		await expect(body).toContainText('After text.', { useInnerText: true });
		await expect(body.getByRole('deletion')).toHaveText(expected.deletedWords);
		await expect(body.getByText('Before', { exact: true }).filter({ visible: true })).toHaveCount(
			expected.deletedWords.length,
		);
		const currentWord = body.getByText('After', { exact: true });
		await expect(currentWord).toBeVisible();
		const highlighted = await currentWord.evaluate(
			(word) => getComputedStyle(word).backgroundColor !== 'rgba(0, 0, 0, 0)',
		);
		expect(highlighted).toBe(expected.highlighted);
	});
}

testInitialState('true', true, { pressed: 'true', deletedWords: ['Before'], highlighted: true });
testInitialState('false', false, { pressed: 'false', deletedWords: [], highlighted: false });
testInitialState('omitted', undefined, {
	pressed: 'true',
	deletedWords: ['Before'],
	highlighted: true,
});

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
		expect(result.code, result.stdout + result.stderr).toBe(0);
		await page.addInitScript((value) => {
			localStorage.setItem('starlight-diff:/:body-visible', value);
		}, saved);
		await page.route('**/*.js', (route) => route.abort());
		await page.goto(`${await fixture.preview()}/ja/config-toggle/`);
		const toggle = page.getByRole('button', { name: '本文の差分表示' });
		const switchTrack = toggle.locator('.diff-toggle__switch');
		const thumb = toggle.locator('.diff-toggle__thumb');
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
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/config-toggle/`);

	await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveCount(0);
	await expect(page.locator(`main .sl-markdown-content ${diffSelector}`)).toHaveCount(0);
	await expect(page.locator('main .sl-markdown-content')).toContainText('After text.');
});
