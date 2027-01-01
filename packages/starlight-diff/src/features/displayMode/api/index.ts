export type { ToggleConfig } from '../internal/application/initializeToggleController';
export { initializeToggleController } from '../internal/application/initializeToggleController';
export { storageKeyForBase } from '../internal/application/manageToggleState';

export function getDisplayModeEntrypoints() {
	const presentation = '../internal/presentation/';
	return {
		header: new URL(`${presentation}Header.astro`, import.meta.url),
		themeSelect: new URL(`${presentation}ThemeSelect.astro`, import.meta.url),
	};
}
