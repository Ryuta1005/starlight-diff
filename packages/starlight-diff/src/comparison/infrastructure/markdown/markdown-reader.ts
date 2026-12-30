import type { Element } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { ascendingListStart, blockSignature, text } from '../../../markup/block-signature';
import { markdownBody } from '../../../markup/parse-markdown';
import { readMetadata } from '../../../markup/read-frontmatter';
import type { MarkdownReader } from '../../application/ports/markdown-reader';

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
