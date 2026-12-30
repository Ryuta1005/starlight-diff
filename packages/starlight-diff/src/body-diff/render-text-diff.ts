import type { Element, ElementContent } from 'hast';
import { bodyDiffElement, createBodyDiffElement } from '../presentation/ui/body-diff/elements';
import { compareText } from './domain/text-diff';

function containsImage(node: Element): boolean {
	return (
		node.tagName === 'img' ||
		node.children.some((child) => child.type === 'element' && containsImage(child))
	);
}

function removedInlineText(value: string): Element {
	return createBodyDiffElement(bodyDiffElement.removedInline, [{ type: 'text', value }]);
}

// Rewrites the rendered paragraph in place against the old one's text, because the rendered
// text, not the source, is what the reader sees. Returns false when nothing differs.
export function applyInlineDiff(current: Element, before: string, after: string) {
	const parts = compareText(before, after);
	if (parts.every((part) => !part.added && !part.removed)) return false;
	let index = 0;
	let consumed = 0;
	let last: ElementContent[] | undefined;
	function rewrite(parent: Element) {
		const result: ElementContent[] = [];
		for (const child of parent.children) {
			if (child.type !== 'text') {
				if (child.type === 'element') rewrite(child);
				result.push(child);
				continue;
			}
			let offset = 0;
			while (offset < child.value.length && index < parts.length) {
				const part = parts[index];
				if (part.removed) {
					result.push(removedInlineText(part.value));
					index++;
					continue;
				}
				const length = Math.min(child.value.length - offset, part.value.length - consumed);
				const chunk = { type: 'text' as const, value: child.value.slice(offset, offset + length) };
				result.push(
					part.added ? createBodyDiffElement(bodyDiffElement.addedInline, [chunk]) : chunk,
				);
				offset += length;
				consumed += length;
				if (consumed === part.value.length) {
					consumed = 0;
					index++;
				}
			}
			last = result;
		}
		parent.children = result;
	}
	// Image alt text is not a text node. Preserve the current element in this case.
	if (containsImage(current)) return false;
	rewrite(current);
	for (const part of parts.slice(index)) {
		if (part.removed) (last ?? current.children).push(removedInlineText(part.value));
	}
	return true;
}
