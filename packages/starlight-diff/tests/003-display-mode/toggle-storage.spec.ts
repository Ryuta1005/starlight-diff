import { expect, test } from '../diff-fixture';
import { document, sources, write } from '../document-fixture';

type IncomingDiffState = {
	root: string | undefined;
	button: string | null;
	visibleText?: string;
};
type ToggleWindow = Window & { __incomingDiffState?: IncomingDiffState[] };

test('restores a saved selection across page navigation, reload, and browser history', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, `${sources}/first.md`, document('title: First page', 'Before first.'));
			await write(root, `${sources}/second.md`, document('title: Second page', 'Before second.'));
		},
		{ base: '/manual/', defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sources}/first.md`,
		document('title: First page', 'After first.'),
	);
	await write(
		fixture.siteRoot,
		`${sources}/second.md`,
		document('title: Second page', 'After second.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	const origin = await fixture.preview();
	await page.goto(`${origin}/manual/ja/first/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	const previousWord = body.getByText('Before', { exact: true });
	await test.step('Select on from the configured default', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(previousWord).toBeVisible();
	});
	await test.step('Restoring the page applies the updated saved off preference', async () => {
		await page.evaluate(() => {
			localStorage.setItem('starlight-diff:/manual/:body-visible', 'off');
			window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
		});
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(body).toHaveText('After first.', { useInnerText: true });
	});
	await test.step('Select on and navigate to another page under the same base', async () => {
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.goto(`${origin}/manual/ja/second/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(previousWord).toBeVisible();
	});
	await test.step('Reload and browser history preserve the selection', async () => {
		await page.reload();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(previousWord).toBeVisible();
		await page.goBack();
		await expect(page).toHaveURL(`${origin}/manual/ja/first/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(previousWord).toBeVisible();
		await page.goForward();
		await expect(page).toHaveURL(`${origin}/manual/ja/second/`);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(previousWord).toBeVisible();
	});
});

test('uses the configured default when the stored selection is invalid', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(root, `${sources}/invalid.md`, document('title: Invalid preference', 'Before.'));
		},
		{ defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sources}/invalid.md`,
		document('title: Invalid preference', 'After.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.addInitScript(() => {
		localStorage.setItem('starlight-diff:/:body-visible', 'visible');
	});
	await page.goto(`${await fixture.preview()}/ja/invalid/`);

	await expect(page.getByRole('button', { name: '本文の差分表示' })).toHaveAttribute(
		'aria-pressed',
		'false',
	);
	await expect(page.locator('main .sl-markdown-content')).toHaveText('After.', {
		useInnerText: true,
	});
});

test('keeps the current page interactive when browser storage is unavailable', {
	tag: '@003-NFR-004',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				`${sources}/storage-error.md`,
				document('title: Storage unavailable', 'Before.'),
			);
		},
		{ defaultVisible: true },
	);
	await write(
		fixture.siteRoot,
		`${sources}/storage-error.md`,
		document('title: Storage unavailable', 'After.'),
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
	await page.goto(`${await fixture.preview()}/ja/storage-error/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	await test.step('The toggle still switches to current text with storage blocked', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.getByText('Before', { exact: true })).toBeVisible();
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(body).toHaveText('After.', { useInnerText: true });
	});
	await test.step('Reload falls back to the configured default', async () => {
		await page.reload();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.getByText('Before', { exact: true })).toBeVisible();
	});
});

test('synchronizes the preference after Astro ClientRouter page swaps', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				`${sources}/router-first.md`,
				document('title: Router first', '[Next page](/ja/router-second/)\n\nBefore first.'),
			);
			await write(
				root,
				`${sources}/router-second.md`,
				document('title: Router second', 'Before second.'),
			);
		},
		{ clientRouter: true, defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sources}/router-first.md`,
		document('title: Router first', '[Next page](/ja/router-second/)\n\nAfter first.'),
	);
	await write(
		fixture.siteRoot,
		`${sources}/router-second.md`,
		document('title: Router second', 'After second.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/router-first/`);

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	const body = page.locator('main .sl-markdown-content');
	await test.step('The selected on state follows the link', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.getByRole('link', { name: 'Next page' }).click();
		await expect(page).toHaveURL(/\/ja\/router-second\/$/);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(body.getByText('Before', { exact: true })).toBeVisible();
	});
	await test.step('Going back shows only the current document after switching off', async () => {
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await page.goBack();
		await expect(page).toHaveURL(/\/ja\/router-first\/$/);
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(body.getByRole('paragraph')).toHaveText(['Next page', 'After first.'], {
			useInnerText: true,
		});
	});
});

test('applies the saved selection to the incoming page before Astro swaps it in', {
	tag: '@003-FR-005',
}, async ({ diffFixture, page }) => {
	const fixture = await diffFixture(
		async (root) => {
			await write(
				root,
				`${sources}/early-first.md`,
				document('title: Early first', '[Next page](/ja/early-second/)\n\nBefore first.'),
			);
			await write(
				root,
				`${sources}/early-second.md`,
				document('title: Early second', '[Previous page](/ja/early-first/)\n\nBefore second.'),
			);
		},
		{ clientRouter: true, defaultVisible: false },
	);
	await write(
		fixture.siteRoot,
		`${sources}/early-first.md`,
		document('title: Early first', '[Next page](/ja/early-second/)\n\nAfter first.'),
	);
	await write(
		fixture.siteRoot,
		`${sources}/early-second.md`,
		document('title: Early second', '[Previous page](/ja/early-first/)\n\nAfter second.'),
	);
	const result = await fixture.build();
	expect(result.code, result.stdout + result.stderr).toBe(0);
	await page.goto(`${await fixture.preview()}/ja/early-first/`);
	await page.evaluate(() => {
		const target = window as ToggleWindow;
		target.__incomingDiffState = [];
		window.document.addEventListener('astro:before-swap', (event) => {
			const newDocument = (event as Event & { newDocument: Document }).newDocument;
			const incoming: IncomingDiffState = {
				root: newDocument.documentElement.dataset.starlightDiff,
				button:
					newDocument
						.querySelector<HTMLButtonElement>('[data-starlight-diff-toggle-button]')
						?.getAttribute('aria-pressed') ?? null,
			};
			target.__incomingDiffState?.push(incoming);
			// The incoming document has no layout until Astro installs it.
			window.document.addEventListener(
				'astro:after-swap',
				() => {
					const body = window.document.querySelector<HTMLElement>('main .sl-markdown-content');
					// biome-ignore lint/performance/useDomNodeTextContent: Only rendered text at swap time can detect a flash of hidden words.
					incoming.visibleText = body?.innerText;
				},
				{ once: true },
			);
		});
	});

	const toggle = page.getByRole('button', { name: '本文の差分表示' });
	await test.step('Switch on and inspect the incoming second page at swap time', async () => {
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await page.getByRole('link', { name: 'Next page' }).click();
		await expect(page).toHaveURL(/\/ja\/early-second\/$/);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		const switchedOn = await page.evaluate(() => (window as ToggleWindow).__incomingDiffState?.[0]);
		expect(switchedOn).toEqual({
			root: 'on',
			button: 'true',
			visibleText: expect.stringMatching(/Before\s*After second\./),
		});
	});

	await test.step('Switch off and inspect the incoming first page at swap time', async () => {
		await toggle.click();
		await page.getByRole('link', { name: 'Previous page' }).click();
		await expect(page).toHaveURL(/\/ja\/early-first\/$/);
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		const switchedOff = await page.evaluate(
			() => (window as ToggleWindow).__incomingDiffState?.[1],
		);
		expect(switchedOff).toEqual({
			root: 'off',
			button: 'false',
			visibleText: expect.stringMatching(/^Next page\s+After first\.$/),
		});
	});
});
