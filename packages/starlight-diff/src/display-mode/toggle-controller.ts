import { releaseBodyDiff, setBodyDiffVisibility } from './toggle-body';
import { readToggleState, writeToggleState } from './toggle-state';

export interface ToggleConfig {
	comparisonEnabled: boolean;
	defaultVisible?: boolean;
	storageKey?: string;
}

const buttonSelector = '[data-starlight-diff-toggle-button]';
const bodySelector = 'main .sl-markdown-content';

function browserStorage(): Storage | undefined {
	try {
		return window.localStorage;
	} catch {
		return;
	}
}

function getSavedVisibility(config: ToggleConfig): boolean {
	if (config.storageKey === undefined || config.defaultVisible === undefined)
		return config.defaultVisible ?? true;
	return readToggleState(browserStorage(), config.storageKey, config.defaultVisible);
}

function syncButtons(visible: boolean, root: Document = document): void {
	for (const button of root.querySelectorAll<HTMLButtonElement>(buttonSelector)) {
		const label = button.querySelector<HTMLElement>('[data-starlight-diff-toggle-label]');
		const text = visible
			? button.dataset.starlightDiffOnLabel
			: button.dataset.starlightDiffOffLabel;
		if (label && text) label.textContent = text;
		button.setAttribute('aria-pressed', String(visible));
		button.disabled = false;
	}
}

function syncToggleVisibility(): void {
	const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(buttonSelector));
	const narrowScreen = window.matchMedia('(max-width: 49.999rem)').matches;
	const mobileMenuOpen = Array.from(
		document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
	).some((button) => button.getAttribute('aria-expanded') === 'true');
	if (narrowScreen && mobileMenuOpen)
		document.documentElement.dataset.starlightDiffMenuOpen = 'true';
	else delete document.documentElement.dataset.starlightDiffMenuOpen;
	const visible = (button: HTMLButtonElement) =>
		button.getClientRects().length > 0 && getComputedStyle(button).visibility !== 'hidden';
	const hasManualToggle = buttons.some(
		(button) => !button.closest('[data-starlight-diff-header-fallback], .theme-actions'),
	);
	const hasVisibleThemeToggle =
		(!narrowScreen || mobileMenuOpen) &&
		buttons.some((button) => button.closest('.theme-actions') !== null && visible(button));
	const hideFallback = hasManualToggle || hasVisibleThemeToggle;
	for (const fallback of document.querySelectorAll<HTMLElement>(
		'[data-starlight-diff-header-fallback]',
	))
		if (fallback.hidden !== hideFallback) fallback.hidden = hideFallback;
}

function syncReadingMode(root: Document, visible: boolean) {
	for (const link of root.querySelectorAll<HTMLAnchorElement>('a[data-starlight-diff-label]')) {
		const label = visible
			? link.dataset.starlightDiffLabel
			: link.dataset.starlightDiffOriginalLabel;
		if (label === undefined) link.removeAttribute('aria-label');
		else link.setAttribute('aria-label', label);
	}
	const notice = root.querySelector<HTMLElement>('[data-starlight-diff-notice]');
	if (!notice) return;
	root.title = visible ? (notice.dataset.starlightDiffNotice ?? root.title) : notice.textContent;
	// ClientRouter copies the title once after navigation. Leave its pending announcement alone.
	for (const announcer of root.querySelectorAll('body > .astro-route-announcer')) {
		if (announcer.textContent && announcer.textContent !== root.title)
			announcer.textContent = root.title;
	}
}

function syncPage(
	config: ToggleConfig,
	visible: boolean,
	persist: boolean,
	root: Document = document,
): void {
	root.documentElement.dataset.starlightDiff = visible ? 'on' : 'off';
	for (const body of root.querySelectorAll<HTMLElement>(bodySelector))
		setBodyDiffVisibility(body, visible);
	syncReadingMode(root, visible);
	syncButtons(visible, root);
	if (persist && config.storageKey !== undefined)
		writeToggleState(browserStorage(), config.storageKey, visible);
}

export function initializeToggleController(config: ToggleConfig): void {
	if (!config.comparisonEnabled) return;
	let currentVisible = getSavedVisibility(config);

	function initializePage() {
		currentVisible = getSavedVisibility(config);
		syncPage(config, currentVisible, false);
	}

	document.addEventListener('click', (event) => {
		if (!(event.target instanceof Element)) return;
		const button = event.target.closest<HTMLButtonElement>(buttonSelector);
		if (!button || button.disabled) return;
		currentVisible = !currentVisible;
		syncPage(config, currentVisible, true);
		syncToggleVisibility();
	});

	document.addEventListener('astro:before-swap', (event) => {
		for (const body of document.querySelectorAll<HTMLElement>(bodySelector)) releaseBodyDiff(body);
		const newDocument = (event as Event & { newDocument?: Document }).newDocument;
		if (newDocument) {
			currentVisible = getSavedVisibility(config);
			syncPage(config, currentVisible, false, newDocument);
		}
	});
	document.addEventListener('astro:page-load', initializePage);
	window.addEventListener('resize', syncToggleVisibility);
	const visibilityObserver = new MutationObserver(syncToggleVisibility);
	visibilityObserver.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['aria-expanded', 'class', 'hidden'],
		childList: true,
		subtree: true,
	});
	window.addEventListener('pageshow', (event) => {
		if (event.persisted) {
			initializePage();
			syncToggleVisibility();
		}
	});
	window.addEventListener('pagehide', (event) => {
		if (event.persisted) return;
		visibilityObserver.disconnect();
		for (const body of document.querySelectorAll<HTMLElement>(bodySelector)) releaseBodyDiff(body);
	});

	initializePage();
	syncToggleVisibility();
}
