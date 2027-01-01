import type { Element, ElementContent } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { text } from '../../../../shared/markup/api';
import { compareText, normalizeQuotes } from '../domain/compare-text';

// Typography applies to visible text only. Keep attributes such as href verbatim.
function normalizeTextQuotes(node: ElementContent): ElementContent {
	if (node.type === 'text') return { ...node, value: normalizeQuotes(node.value) };
	if (node.type === 'element') return { ...node, children: node.children.map(normalizeTextQuotes) };
	return node;
}

function containsImage(node: Element): boolean {
	return (
		node.tagName === 'img' ||
		node.children.some((child) => child.type === 'element' && containsImage(child))
	);
}

// Only commit the replacement once all old words have a non-interactive home.
export function applyInlineDiff(current: Element, previous: Element) {
	if (containsImage(previous) || containsImage(current)) return 'block';
	const parts = compareText(text(previous), text(current));
	if (!parts.some((part) => part.added || part.removed)) {
		const before = toHtml(previous.children.map(normalizeTextQuotes));
		const after = toHtml(current.children.map(normalizeTextQuotes));
		return before === after ? 'unchanged' : 'block';
	}

	let index = 0;
	let consumed = 0;
	let insideLinkDeletion = false;
	function emitRemoval(output: ElementContent[], inLink: boolean) {
		if (!parts[index]?.removed) return;
		if (inLink) insideLinkDeletion = true;
		output.push({
			type: 'element',
			tagName: 'del',
			properties: { className: ['starlight-diff-inline-removed'], dataPagefindIgnore: true },
			children: [{ type: 'text', value: parts[index++].value }],
		});
	}

	function rewrite(parent: Element, inLink: boolean): ElementContent[] {
		const result: ElementContent[] = [];
		for (const child of parent.children) {
			if (child.type === 'element') {
				const link = child.tagName === 'a';
				if (link) emitRemoval(result, inLink);
				result.push({ ...child, children: rewrite(child, inLink || link) });
			} else if (child.type === 'text') {
				// Diff words and inline markup may split the same text at different offsets.
				let offset = 0;
				while (offset < child.value.length) {
					emitRemoval(result, inLink);
					const part = parts[index];
					const length = Math.min(child.value.length - offset, part.value.length - consumed);
					const chunk = {
						type: 'text' as const,
						value: child.value.slice(offset, offset + length),
					};
					result.push(
						part.added
							? {
									type: 'element',
									tagName: 'span',
									properties: { className: ['starlight-diff-inline-added'] },
									children: [chunk],
								}
							: chunk,
					);
					offset += length;
					consumed += length;
					if (consumed === part.value.length) {
						consumed = 0;
						index++;
					}
				}
			} else result.push(child);
		}
		return result;
	}
	const children = rewrite(current, false);
	if (insideLinkDeletion) return 'block';
	emitRemoval(children, false);
	current.children = children;
	return 'inline';
}
