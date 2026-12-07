import { createRequire } from 'node:module';
import type { MarkdownHeading } from 'astro';
import type { ElementContent, RootContent } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { toHast } from 'mdast-util-to-hast';
import { gfm } from 'micromark-extension-gfm';

const require = createRequire(import.meta.url);

export function markdownTitle(source: string): string | undefined {
	// Older Astro versions do not expose this parser. Archived metadata can also be invalid.
	try {
		const { parseFrontmatter }: typeof import('astro/markdown') = require('astro/markdown');
		const { title } = parseFrontmatter(source).frontmatter;
		return typeof title === 'string' ? title.trim() || undefined : undefined;
	} catch {
		return undefined;
	}
}

export function markdownSlug(source: string): string | undefined {
	try {
		const { parseFrontmatter }: typeof import('astro/markdown') = require('astro/markdown');
		const { slug } = parseFrontmatter(source).frontmatter;
		return typeof slug === 'string' ? slug.trim() || undefined : undefined;
	} catch {
		return undefined;
	}
}

export function markdownBody(source: string) {
	const frontmatter = /^\uFEFF?---[\t ]*\r?\n[\s\S]*?^---[\t ]*(?=\r?$)/m.exec(source);
	// Blank the frontmatter while preserving the line numbers used by the diff.
	const body =
		frontmatter?.index === 0
			? frontmatter[0].replace(/[^\r\n]/g, ' ') + source.slice(frontmatter[0].length)
			: source;
	return toHast(fromMarkdown(body, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] }));
}

export function text(node: RootContent): string {
	if (node.type === 'text') return node.value;
	if (node.type !== 'element') return '';
	if (node.tagName === 'img') return String(node.properties.alt ?? '');
	return node.children.map(text).join('');
}

// Render historical markup without reviving its links, images, or controls.
export function removedContent(node: RootContent): ElementContent[] {
	if (node.type !== 'element') return node.type === 'text' ? [node] : [];
	if (node.tagName === 'img') return [{ type: 'text', value: text(node) }];
	const children = node.children.flatMap(removedContent);
	if (node.tagName === 'a' || node.tagName === 'input') return children;
	return [{ ...node, properties: {}, children }];
}

export function renderDeletedMarkdown(source: string) {
	const root = markdownBody(source);
	const children = root.type === 'root' ? root.children.flatMap(removedContent) : [];
	const headings: MarkdownHeading[] = [];
	function visit(node: ElementContent) {
		if (node.type !== 'element') return;
		if (/^h[1-6]$/.test(node.tagName)) {
			const id = `section-${headings.length + 1}`;
			node.properties.id = id;
			headings.push({ depth: Number(node.tagName[1]), slug: id, text: text(node).trim() });
		}
		for (const child of node.children) visit(child);
	}
	for (const child of children) visit(child);
	return { html: toHtml({ type: 'root', children }), headings };
}
