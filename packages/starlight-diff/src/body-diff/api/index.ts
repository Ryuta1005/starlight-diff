import { fileURLToPath } from 'node:url';

export const markdownContentEntrypoint = fileURLToPath(
	new URL('../internal/presentation/MarkdownContent.astro', import.meta.url),
);
