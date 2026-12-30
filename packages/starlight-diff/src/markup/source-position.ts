// Astro's Markdown loader trims the body. MDX retains the original line numbers.
export function frontmatterEnd(source: string) {
	// Astro accepts a BOM or blank lines before the opening YAML or TOML fence.
	const match = /^(?:\uFEFF?|\s*\n)(---|\+\+\+)[\s\S]*?\n\1/.exec(source);
	return match?.[0].length ?? 0;
}

export function lineOffset(sourcePath: string, source: string) {
	if (sourcePath.toLowerCase().endsWith('.mdx')) return 0;
	const body = source.slice(frontmatterEnd(source)).trimStart();
	const prefix = source.slice(0, source.length - body.length);
	return prefix.split('\n').length - 1;
}
