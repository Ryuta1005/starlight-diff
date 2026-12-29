import type { MarkdownHeading } from 'astro';
import type { ElementContent, RootContent } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { text } from '../../markup/block-signature.js';
import { markdownBody } from '../../markup/parse-markdown.js';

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
