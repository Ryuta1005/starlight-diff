// Astro's Markdown loader trims the body. MDX retains the original line numbers.
export function frontmatterEnd(source: string) {
	const match = /^\uFEFF?---[\t ]*\r?\n[\s\S]*?^---[\t ]*(?=\r?$)/m.exec(source);
	return match?.index === 0 ? match[0].length : 0;
}

export function lineOffset(sourcePath: string, source: string) {
	if (sourcePath.toLowerCase().endsWith('.mdx')) return 0;
	const body = source.slice(frontmatterEnd(source)).trimStart();
	const prefix = source.slice(0, source.length - body.length);
	return prefix.split('\n').length - 1;
}
