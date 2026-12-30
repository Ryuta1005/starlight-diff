import type { Locator } from '@playwright/test';
import { expect, test } from '../diff-fixture';
import { document as markdown, sources, write } from '../document-fixture';

const previous = [
	'Obsolete introduction.',
	'Read this first.',
	'Retired note.',
	'Removed warning.',
	'## Setup',
	'Outdated setup instructions.',
	'Retired prerequisite.',
	'### More',
	'Use [**legacy** guide](/ja/) with `npm`.',
	'1. Install\n2. Uninstall',
].join('\n\n');

const current = [
	'Read this first.',
	// Keeping the blank lines splits the two removals into separate Git hunks.
	'## Setup\n\n',
	'### More',
	'Use [**current** guide](/ja/developer/rules/) with `npm`.',
	'4. Install\n5. Run',
	'Author edits: <ins>accepted</ins> and <del>rejected</del>.',
].join('\n\n');

function writePage(root: string, name: string, body: string) {
	return write(root, `${sources}/${name}.md`, markdown(`title: ${name}`, body));
}

async function readingView(body: Locator) {
	await body.evaluate(async () => {
		await document.fonts.ready;
	});
	const blocks = await body.locator(':scope > *:visible').evaluateAll((elements) =>
		elements.map((element) => {
			const { top, left, height, width } = element.getBoundingClientRect();
			return { top, left, height, width };
		}),
	);
	await body.selectText();
	return {
		blocks,
		selection: await body.evaluate(() => String(window.getSelection())),
		accessibility: await body.ariaSnapshot(),
	};
}

test('matches unmodified Starlight layout, selection and reading order on built pages with diffs off', {
	tag: '@003-FR-003',
}, async ({ diffFixture, page }) => {
	const body = page.locator('main .sl-markdown-content');
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const { reference, origin } =
		await test.step('Given the same pages built with and without the plugin', async () => {
			const prepare = async (root: string) => {
				await writePage(root, 'modified', previous);
				await writePage(root, 'unchanged', current);
			};
			const control = await diffFixture(prepare, { plugin: false });
			const fixture = await diffFixture(prepare);
			for (const site of [control, fixture]) {
				await writePage(site.siteRoot, 'modified', current);
				await writePage(site.siteRoot, 'new', current);
				const result = await site.build();
				expect(result.code, result.stdout + result.stderr).toBe(0);
			}
			const origin = await fixture.preview();
			await page.goto(`${origin}/ja/modified/`);
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
			await expect(body.getByText('Obsolete introduction.')).toBeVisible();
			await expect(body.getByText('Removed warning.')).toBeVisible();
			await expect(body.getByText('Outdated setup instructions.')).toBeVisible();
			await expect(body.getByText('Retired prerequisite.')).toBeVisible();
			return { reference: await control.preview(), origin };
		});

	await test.step('When the reader switches diffs off', () => toggle.click());
	for (const name of ['modified', 'new', 'unchanged']) {
		await test.step(`Then the ${name} page matches the original Starlight view`, async () => {
			await page.goto(`${reference}/ja/${name}/`);
			await expect(toggle).toHaveCount(0);
			await expect(body.getByRole('heading', { name: 'Setup' })).toBeVisible();
			const expected = await readingView(body);
			expect(expected.blocks).toHaveLength(6);
			expect(expected.selection).toContain('Use current guide with npm.');

			await page.goto(`${origin}/ja/${name}/`);
			await expect(toggle).toHaveAttribute('aria-pressed', 'false');
			expect(await readingView(body)).toEqual(expected);
			await expect(body.locator('ol:visible')).toHaveAttribute('start', '4');
			const guide = body.getByRole('link', { name: 'current guide' });
			await expect(guide).toHaveAttribute('href', '/ja/developer/rules/');
			await expect(guide.locator('strong')).toHaveText('current', { useInnerText: true });
			await expect(body.locator('ins:visible')).toHaveText('accepted');
			await expect(body.locator('del:visible')).toHaveText('rejected');
		});
	}
});
