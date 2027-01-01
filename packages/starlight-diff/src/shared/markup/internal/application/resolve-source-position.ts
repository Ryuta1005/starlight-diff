import { extractFrontmatter } from 'astro/markdown';

// Astro returns the text inside the two three-character fences. Preserve the line
// breaks without parsing YAML/TOML again, even for malformed historical metadata.
export function sourceBody(source: string) {
	const metadata = extractFrontmatter(source);
	if (metadata === undefined) return source;
	const body = source.trimStart().slice(3 + metadata.length + 3);
	const prefix = source.slice(0, source.length - body.length);
	return prefix.replace(/[^\r\n]/g, '') + body;
}

// Astro trims Markdown before conversion. MDX keeps its original coordinates.
export function lineOffset(sourcePath: string, source: string) {
	if (sourcePath.toLowerCase().endsWith('.mdx')) return 0;
	const body = sourceBody(source);
	return body.slice(0, body.length - body.trimStart().length).split('\n').length - 1;
}
