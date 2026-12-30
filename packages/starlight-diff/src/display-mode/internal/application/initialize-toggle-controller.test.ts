import { JSDOM } from 'jsdom';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeToggleController } from './initialize-toggle-controller';

const storageKey = 'starlight-diff:/manual/:body-visible';
const config = { comparisonEnabled: true, defaultVisible: true, storageKey } as const;
const pageHtml =
	'<button disabled data-starlight-diff-toggle-button data-starlight-diff-on-label="On" data-starlight-diff-off-label="Off">' +
	'<span data-starlight-diff-toggle-label>Initial</span></button>' +
	'<main><div class="sl-markdown-content"><del class="starlight-diff-inline-removed">Old</del>' +
	'<span class="starlight-diff-inline-added">New</span></div></main>';

let window: JSDOM['window'];
let document: Document;
let matchMedia: ReturnType<typeof vi.fn>;

function element<T extends HTMLElement = HTMLElement>(selector: string, root: Document = document) {
	const match = root.querySelector<T>(selector);
	assert.isNotNull(match);
	return match;
}

beforeEach(() => {
	window = new JSDOM(pageHtml, { url: 'https://docs.example.invalid/manual/' }).window;
	document = window.document;
	matchMedia = vi.fn(() => ({ matches: false }));
	Object.defineProperty(window, 'matchMedia', { configurable: true, value: matchMedia });
	vi.stubGlobal('window', window);
	vi.stubGlobal('document', document);
	vi.stubGlobal('Element', window.Element);
	vi.stubGlobal('MutationObserver', window.MutationObserver);
	vi.stubGlobal('getComputedStyle', window.getComputedStyle.bind(window));
});

afterEach(() => {
	window.dispatchEvent(new window.PageTransitionEvent('pagehide'));
	window.close();
	vi.unstubAllGlobals();
});

describe('toggle controller', () => {
	it('leaves the page untouched when comparison is disabled', () => {
		initializeToggleController({ comparisonEnabled: false });
		element('button').click();

		expect(document.documentElement.dataset.starlightDiff).toBeUndefined();
		expect(element('main').textContent).toBe('OldNew');
		expect(element('button').hasAttribute('disabled')).toBe(true);
		expect(window.localStorage.getItem(storageKey)).toBeNull();
	});

	it('updates the mode, labels and saved preference only for an enabled toggle click', () => {
		window.localStorage.setItem(storageKey, 'off');
		const button = element<HTMLButtonElement>('button');
		const label = element('button span');
		const body = element('.sl-markdown-content');
		initializeToggleController(config);

		expect(button.getAttribute('aria-pressed')).toBe('false');
		expect(button.disabled).toBe(false);
		expect(label.textContent).toBe('Off');
		expect(document.documentElement.dataset.starlightDiff).toBe('off');

		document.dispatchEvent(new window.MouseEvent('click'));
		body.click();
		button.disabled = true;
		label.click();
		expect(window.localStorage.getItem(storageKey)).toBe('off');
		expect(document.documentElement.dataset.starlightDiff).toBe('off');

		button.disabled = false;
		label.click();
		expect(document.documentElement.dataset.starlightDiff).toBe('on');
		expect(button.getAttribute('aria-pressed')).toBe('true');
		expect(label.textContent).toBe('On');
		expect(body.textContent).toBe('OldNew');
		expect(window.localStorage.getItem(storageKey)).toBe('on');
	});

	it('keeps a toggle without optional labels operable', () => {
		document.body.innerHTML = '<button data-starlight-diff-toggle-button>Differences</button>';
		const button = element('button');
		initializeToggleController(config);

		expect(button.getAttribute('aria-pressed')).toBe('true');
		button.click();
		expect(button.getAttribute('aria-pressed')).toBe('false');
		expect(button.textContent).toBe('Differences');
		expect(window.localStorage.getItem(storageKey)).toBe('off');
	});

	it('keeps the page interactive when the browser blocks access to local storage', () => {
		vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
			throw new window.DOMException('Storage is unavailable', 'SecurityError');
		});
		initializeToggleController({ ...config, defaultVisible: false });

		expect(document.documentElement.dataset.starlightDiff).toBe('off');
		element('button').click();
		expect(document.documentElement.dataset.starlightDiff).toBe('on');
		expect(element('button').getAttribute('aria-pressed')).toBe('true');
	});

	it('applies the saved preference to the incoming document before an Astro swap', () => {
		initializeToggleController(config);
		const incoming = new window.DOMParser().parseFromString(pageHtml, 'text/html');
		window.localStorage.setItem(storageKey, 'off');
		document.dispatchEvent(
			Object.assign(new window.Event('astro:before-swap'), { newDocument: incoming }),
		);

		expect(incoming.documentElement.dataset.starlightDiff).toBe('off');
		expect(element('button', incoming).getAttribute('aria-pressed')).toBe('false');

		expect(document.documentElement.dataset.starlightDiff).toBe('on');
	});

	it('reads storage again when Astro loads the page and when history restores it', () => {
		initializeToggleController(config);
		document.dispatchEvent(new window.Event('astro:before-swap'));
		window.localStorage.setItem(storageKey, 'off');
		document.dispatchEvent(new window.Event('astro:page-load'));
		expect(document.documentElement.dataset.starlightDiff).toBe('off');

		window.dispatchEvent(new window.PageTransitionEvent('pagehide', { persisted: true }));
		window.localStorage.setItem(storageKey, 'on');
		window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));

		expect(document.documentElement.dataset.starlightDiff).toBe('on');
		expect(element('button').getAttribute('aria-pressed')).toBe('true');

		window.localStorage.setItem(storageKey, 'off');
		window.dispatchEvent(new window.PageTransitionEvent('pageshow'));
		expect(document.documentElement.dataset.starlightDiff).toBe('on');
	});

	it('restores the author label or the implicit name and switches the archive title', () => {
		document.body.insertAdjacentHTML(
			'beforeend',
			'<a data-starlight-diff-label="Home (Added)">Home</a><a aria-label="Custom" data-starlight-diff-original-label="Custom" data-starlight-diff-label="Custom (Modified)">Title</a><p data-starlight-diff-notice="Previous title">Deleted</p>',
		);
		initializeToggleController(config);
		const labels = () =>
			Array.from(document.querySelectorAll('a'), (a) => a.getAttribute('aria-label'));
		expect(labels()).toEqual(['Home (Added)', 'Custom (Modified)']);
		expect(document.title).toBe('Previous title');
		element('button').click();
		expect(labels()).toEqual([null, 'Custom']);
		expect(document.title).toBe('Deleted');
	});

	it('targets the notice with diff saved off and the archive title when re-enabled', () => {
		document.body.insertAdjacentHTML(
			'afterbegin',
			`<a class="sl-skip-link" href="#_top">Skip to content</a>
			<h1 id="_top">Archive</h1>
			<p id="starlight-diff-notice" data-starlight-diff-notice="Archive">Deleted</p>`,
		);
		window.localStorage.setItem(storageKey, 'off');
		initializeToggleController(config);
		const skipLink = element<HTMLAnchorElement>('a');
		expect(skipLink.hash).toBe('#starlight-diff-notice');
		element('button').click();
		expect(skipLink.hash).toBe('#_top');
	});

	it('updates an existing route announcement without filling a pending announcement', () => {
		document.body.insertAdjacentHTML(
			'beforeend',
			`
			<p data-starlight-diff-notice="Archive">Deleted</p>
			<div class="astro-route-announcer">Archive</div>
			<div class="astro-route-announcer"></div>
		`,
		);
		const announcements = () =>
			Array.from(document.querySelectorAll('.astro-route-announcer'), (node) => node.textContent);
		initializeToggleController(config);
		element('button').click();
		expect(announcements()).toEqual(['Deleted', '']);
		element('button').click();
		expect(announcements()).toEqual(['Archive', '']);
	});

	it('uses the header fallback when the theme toggle is hidden or the narrow menu is closed', async () => {
		document.body.innerHTML =
			'<div class="theme-actions"><button data-starlight-diff-toggle-button>Theme</button></div>' +
			'<div data-starlight-diff-header-fallback><button data-starlight-diff-toggle-button>Fallback</button></div>' +
			'<button aria-expanded="false">Menu</button>';
		const theme = element('.theme-actions button');
		const fallback = element('[data-starlight-diff-header-fallback]');
		const menu = element('button[aria-expanded]');
		const rect = new window.DOMRect(0, 0, 10, 10);
		vi.spyOn(theme, 'getClientRects').mockReturnValue(Object.assign([rect], { item: () => rect }));
		theme.style.visibility = 'hidden';
		initializeToggleController(config);
		expect(fallback.hidden).toBe(false);

		theme.style.visibility = 'visible';
		window.dispatchEvent(new window.Event('resize'));
		expect(fallback.hidden).toBe(true);

		matchMedia.mockReturnValue({ matches: true });
		window.dispatchEvent(new window.Event('resize'));
		expect(fallback.hidden).toBe(false);

		menu.setAttribute('aria-expanded', 'true');
		await vi.waitFor(() => expect(fallback.hidden).toBe(true));
		expect(document.documentElement.dataset.starlightDiffMenuOpen).toBe('true');

		menu.setAttribute('aria-expanded', 'false');
		await vi.waitFor(() => expect(fallback.hidden).toBe(false));
		expect(document.documentElement.dataset.starlightDiffMenuOpen).toBeUndefined();
	});

	it('hides the header fallback if the page already provides a manual toggle', () => {
		document.body.insertAdjacentHTML(
			'beforeend',
			'<div data-starlight-diff-header-fallback><button data-starlight-diff-toggle-button>Fallback</button></div>',
		);
		initializeToggleController(config);

		expect(element('[data-starlight-diff-header-fallback]').hidden).toBe(true);
		expect(element('body > button').hasAttribute('disabled')).toBe(false);
	});

	it('stops observing menu changes after a page is discarded', async () => {
		document.body.insertAdjacentHTML('beforeend', '<button aria-expanded="false">Menu</button>');
		matchMedia.mockReturnValue({ matches: true });
		initializeToggleController(config);
		const menu = element('button[aria-expanded]');

		window.dispatchEvent(new window.PageTransitionEvent('pagehide'));
		menu.setAttribute('aria-expanded', 'true');
		await Promise.resolve();

		expect(document.documentElement.dataset.starlightDiffMenuOpen).toBeUndefined();
	});
});
