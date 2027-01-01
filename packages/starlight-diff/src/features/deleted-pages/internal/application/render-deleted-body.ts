import type { MarkdownHeading } from 'astro';
import type { ElementContent, Root } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { removedContent, text } from '../../../../shared/markup/api';

export function renderDeletedBody(root: Root) {
	const children = root.children.flatMap(removedContent);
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
