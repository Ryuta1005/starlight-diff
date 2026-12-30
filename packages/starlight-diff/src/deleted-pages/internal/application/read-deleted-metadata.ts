import { parseFrontmatter } from 'astro/markdown';

export function readMetadata(source: string) {
	try {
		const { title, slug } = parseFrontmatter(source).frontmatter;
		return {
			title: typeof title === 'string' ? title.trim() || undefined : undefined,
			slug: slug ? String(slug) : undefined,
		};
	} catch (error) {
		if (!(error instanceof Error)) throw error;
		if (error.name === 'YAMLParseError' || error.constructor.name === 'TomlError') return {};
		// YAML resolves aliases after parsing and reports missing anchors as ReferenceError.
		if (error instanceof ReferenceError && error.message.startsWith('Unresolved alias ')) return {};
		throw error;
	}
}
