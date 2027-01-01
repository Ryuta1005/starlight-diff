import { fileURLToPath } from 'node:url';

export const sidebarMiddlewareEntrypoint = fileURLToPath(
	new URL('../internal/presentation/markSidebarChanges.ts', import.meta.url),
);
export const sidebarStylesheet = fileURLToPath(
	new URL('../internal/presentation/sidebarDiff.css', import.meta.url),
);
