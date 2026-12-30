import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function nonEmptyString(value: unknown) {
	return typeof value === 'string' ? value.trim() || undefined : undefined;
}

export function readMetadata(source: string) {
	// Older Astro versions may lack the parser and archived metadata can be invalid.
	try {
		const { parseFrontmatter }: typeof import('astro/markdown') = require('astro/markdown');
		const { title, slug } = parseFrontmatter(source).frontmatter;
		return { title: nonEmptyString(title), slug: slug ? String(slug) : undefined };
	} catch {
		return {};
	}
}
