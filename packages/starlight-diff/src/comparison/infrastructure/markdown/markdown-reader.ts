import { createRequire } from 'node:module';
import type { Element } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { ascendingListStart, blockSignature, text } from '../../../markup/block-signature.js';
import { markdownBody } from '../../../markup/parse-markdown.js';
import type { MarkdownReader } from '../../application/ports/markdown-reader.js';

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

function blockKind(node: Element) {
	switch (node.tagName) {
		case 'p':
			return 'paragraph';
		case 'ul':
			return 'unordered-list';
		case 'ol':
			return 'ordered-list';
		default:
			return 'other';
	}
}

export const markdownReader: MarkdownReader<Element> = {
	readMetadata,
	readBlocks(source) {
		const root = markdownBody(source);
		if (root.type !== 'root') return [];
		return root.children.flatMap((node) => {
			if (node.type !== 'element' || !node.position) return [];
			return [
				{
					node,
					start: node.position.start.line,
					end: node.position.end.line,
					kind: blockKind(node),
					text: text(node),
					comparisonKey: toHtml(node),
					signature: blockSignature(node),
					listStart: ascendingListStart(node),
				},
			];
		});
	},
};
