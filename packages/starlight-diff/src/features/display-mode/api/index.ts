export type { ToggleConfig } from '../internal/application/initialize-toggle-controller';
export { initializeToggleController } from '../internal/application/initialize-toggle-controller';
export { storageKeyForBase } from '../internal/application/manage-toggle-state';

export function getDisplayModeEntrypoints() {
	const presentation = '../internal/presentation/';
	return {
		header: new URL(`${presentation}Header.astro`, import.meta.url),
		themeSelect: new URL(`${presentation}ThemeSelect.astro`, import.meta.url),
	};
}
