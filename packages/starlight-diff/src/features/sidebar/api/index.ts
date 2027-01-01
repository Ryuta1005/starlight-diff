import { fileURLToPath } from 'node:url';

export const sidebarMiddlewareEntrypoint = fileURLToPath(
	new URL('../internal/presentation/mark-sidebar-changes.ts', import.meta.url),
);
export const sidebarStylesheet = fileURLToPath(
	new URL('../internal/presentation/sidebar-diff.css', import.meta.url),
);
