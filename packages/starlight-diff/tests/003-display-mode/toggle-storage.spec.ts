import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, test } from '../diff-fixture.js';

const sourceDir = 'src/content/docs/ja';
type IncomingDiffState = {
	root: string | undefined;
	button: string | null;
	body: string | undefined;
};
type ToggleWindow = Window & { __incomingDiffState?: IncomingDiffState[] };

async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

function document(title: string, body: string) {
	return `---\ntitle: ${title}\n---\n${body}\n`;
}

test('restores a saved selection across page navigation, reload, and browser history', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, `${sourceDir}/first.md`, document('First page', 'Before first.'));
			await write(root, `${sourceDir}/second.md`, document('Second page', 'Before second.'));
		},
		{ base: '/manual/', defaultVisible: false },
	);
	await write(fixture.siteRoot, `${sourceDir}/first.md`, document('First page', 'After first.'));
	await write(fixture.siteRoot, `${sourceDir}/second.md`, document('Second page', 'After second.'));
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given the first page opens with its configured OFF default', async () => {
		await page.goto(`${origin}/manual/ja/first/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	});
	const secondToggle = page.getByRole('button', { name: '本文の差分表示' });
	const firstToggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('When the reader turns diffs on and the saved preference changes to OFF', async () => {
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.evaluate(() => {
			localStorage.setItem('starlight-diff:/manual/:body-visible', 'off');
			window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
		});
	});
	await test.step('Then the current page restores the saved OFF state', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.locator('main .sl-markdown-content')).not.toContainText('Before first.');
	});
	await test.step('When the reader turns diffs on and opens the second page', async () => {
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.goto(`${origin}/manual/ja/second/`);
	});
	await test.step('Then navigation, reload, and history restore the saved ON state', async () => {
		await expect(secondToggle).toHaveAttribute('aria-pressed', 'true');
		await page.reload();
		await expect(secondToggle).toHaveAttribute('aria-pressed', 'true');
		await page.goBack();
		await expect(firstToggle).toHaveAttribute('aria-pressed', 'true');
		await page.goForward();
		await expect(secondToggle).toHaveAttribute('aria-pressed', 'true');
	});
});

test('restores the saved selection in another tab and the next browser visit', {
	tag: '@003-FR-005',
}, async ({ browser, diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, `${sourceDir}/tab-first.md`, document('First tab page', 'Before first.'));
			await write(
				root,
				`${sourceDir}/tab-second.md`,
				document('Second tab page', 'Before second.'),
			);
		},
		{ defaultVisible: true },
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/tab-first.md`,
		document('First tab page', 'After first.'),
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/tab-second.md`,
		document('Second tab page', 'After second.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given diff mode is ON on the first page', async () => {
		await page.goto(`${origin}/ja/tab-first/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	});
	await test.step('When the reader saves OFF on the first page', async () => {
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	});
	const secondTab = await page.context().newPage();
	await test.step('When the reader opens the second page in another tab', () =>
		secondTab.goto(`${origin}/ja/tab-second/`));
	await test.step('Then the second tab restores OFF and shows the normal body', async () => {
		await expect(secondTab.getByRole('button', { name: '本文の差分表示' })).toHaveAttribute(
			'aria-pressed',
			'false',
		);
		await expect(secondTab.locator('main .sl-markdown-content')).toContainText('After second.');
		await expect(secondTab.locator('main .sl-markdown-content')).not.toContainText(
			'Before second.',
		);
	});

	const savedBrowserState = await page.context().storageState();
	const returningContext = await browser.newContext({ storageState: savedBrowserState });
	try {
		const returningPage = await returningContext.newPage();
		await test.step('When the reader opens the site in a returning browser context', () =>
			returningPage.goto(`${origin}/ja/tab-first/`));
		await test.step('Then the saved OFF state overrides the configured ON default', async () => {
			await expect(returningPage.getByRole('button', { name: '本文の差分表示' })).toHaveAttribute(
				'aria-pressed',
				'false',
			);
			await expect(returningPage.locator('main .sl-markdown-content')).toContainText(
				'After first.',
			);
			await expect(returningPage.locator('main .sl-markdown-content')).not.toContainText(
				'Before first.',
			);
		});
	} finally {
		await returningContext.close();
	}
});

test('uses the configured default when the stored selection is invalid', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, `${sourceDir}/invalid.md`, document('Invalid preference', 'Before.'));
		},
		{ defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/invalid.md`,
		document('Invalid preference', 'After.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.addInitScript(() => {
		localStorage.setItem('starlight-diff:/:body-visible', 'visible');
	});
	await test.step('Given an invalid saved selection and a false default', async () => {
		await page.goto(`${await fixture.preview()}/ja/invalid/`);
	});
	await test.step('Then the false default controls the button and rendered body', async () => {
		await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveAttribute(
			'aria-pressed',
			'false',
		);
		await expect(page.locator('main .sl-markdown-content')).toContainText('After.');
		await expect(page.locator('main .sl-markdown-content')).not.toContainText('Before.');
	});
});

test('keeps the current page interactive when browser storage is unavailable', {
	tag: '@003-NFR-004',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				`${sourceDir}/storage-error.md`,
				document('Storage unavailable', 'Before.'),
			);
		},
		{ defaultVisible: true },
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/storage-error.md`,
		document('Storage unavailable', 'After.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			configurable: true,
			get() {
				throw new DOMException('Storage blocked');
			},
		});
	});
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given browser storage access throws on the diff page', async () => {
		await page.goto(`${await fixture.preview()}/ja/storage-error/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	});
	await test.step('When the reader toggles diff mode despite unavailable storage', () =>
		toggle.click());
	await test.step('Then the current page remains interactive and renders the selected mode', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.locator('main .sl-markdown-content')).toContainText('After.');
		await expect(page.locator('main .sl-markdown-content')).not.toContainText('Before.');
	});
	await test.step('When the page is reloaded after storage failed', () => page.reload());
	await test.step('Then the configured default is used and the diff is available', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(
			page.locator('main .sl-markdown-content .starlight-diff-inline-removed'),
		).toHaveText('Before');
	});
});

test('synchronizes the preference after Astro ClientRouter page swaps', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				`${sourceDir}/router-first.md`,
				document('Router first', '[Next page](/ja/router-second/)\n\nBefore first.'),
			);
			await write(
				root,
				`${sourceDir}/router-second.md`,
				document('Router second', 'Before second.'),
			);
		},
		{ clientRouter: true, defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/router-first.md`,
		document('Router first', '[Next page](/ja/router-second/)\n\nAfter first.'),
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/router-second.md`,
		document('Router second', 'After second.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const secondToggle = page.getByRole('button', { name: '本文の差分表示' });
	const firstToggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Given the ClientRouter page opens with its configured OFF default', async () => {
		await page.goto(`${await fixture.preview()}/ja/router-first/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
	});
	await test.step('When diff mode is enabled and the reader navigates to the next page', async () => {
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.getByRole('link', { name: 'Next page' }).click();
	});
	await test.step('Then the swapped page shows its saved diff state and diff body', async () => {
		await expect(page).toHaveURL(/\/ja\/router-second\/$/);
		await expect(secondToggle).toHaveAttribute('aria-pressed', 'true');
		await expect(
			page.locator('main .sl-markdown-content .starlight-diff-inline-removed'),
		).toContainText('Before');
	});
	await test.step('When diff mode is disabled and the reader goes back', async () => {
		await secondToggle.click();
		await expect(secondToggle).toHaveAttribute('aria-pressed', 'false');
		await page.goBack();
	});
	await test.step('Then the prior page reflects the saved OFF state', async () => {
		await expect(firstToggle).toHaveAttribute('aria-pressed', 'false');
		await expect(page.locator('main .sl-markdown-content')).toContainText('After first.');
	});
});

test('applies the saved selection to the incoming page before Astro swaps it in', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				`${sourceDir}/early-first.md`,
				document('Early first', '[Next page](/ja/early-second/)\n\nBefore first.'),
			);
			await write(
				root,
				`${sourceDir}/early-second.md`,
				document('Early second', '[Previous page](/ja/early-first/)\n\nBefore second.'),
			);
		},
		{ clientRouter: true, defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/early-first.md`,
		document('Early first', '[Next page](/ja/early-second/)\n\nAfter first.'),
	);
	await write(
		fixture.siteRoot,
		`${sourceDir}/early-second.md`,
		document('Early second', '[Previous page](/ja/early-first/)\n\nAfter second.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await test.step('Given an incoming-page state observer is installed before navigation', async () => {
		await page.goto(`${await fixture.preview()}/ja/early-first/`);
		await page.evaluate(() => {
			const target = window as ToggleWindow;
			target.__incomingDiffState = [];
			window.document.addEventListener('astro:before-swap', (event) => {
				const newDocument = (event as Event & { newDocument: Document }).newDocument;
				const body = newDocument.querySelector<HTMLElement>('main .sl-markdown-content');
				target.__incomingDiffState?.push({
					root: newDocument.documentElement.dataset.starlightDiff,
					button:
						newDocument
							.querySelector<HTMLButtonElement>('[data-starlight-diff-toggle-button]')
							?.getAttribute('aria-pressed') ?? null,
					body: body?.dataset.starlightDiff,
				});
			});
		});
	});

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('When diff mode is enabled and the next page opens', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.getByRole('link', { name: 'Next page' }).click();
	});
	await test.step('Then the incoming document has ON state before it swaps in', async () => {
		await expect(page).toHaveURL(/\/ja\/early-second\/$/);
		const switchedOn = await page.evaluate(() => (window as ToggleWindow).__incomingDiffState?.[0]);
		expect(switchedOn).toEqual({ root: 'on', button: 'true', body: 'on' });
		await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveAttribute(
			'aria-pressed',
			'true',
		);
	});
	await test.step('When diff mode is turned off and the previous page opens', async () => {
		await page.getByRole('button', { name: '本文の差分表示' }).click();
		await page.getByRole('link', { name: 'Previous page' }).click();
	});
	await test.step('Then the incoming document has OFF state before it swaps in', async () => {
		await expect(page).toHaveURL(/\/ja\/early-first\/$/);
		const switchedOff = await page.evaluate(
			() => (window as ToggleWindow).__incomingDiffState?.[1],
		);
		expect(switchedOff).toEqual({ root: 'off', button: 'false', body: 'off' });
	});
});
