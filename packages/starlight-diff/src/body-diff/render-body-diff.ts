import type { Element, Root, RootContent } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { htmlToHast } from 'satteri';
import type { BodyDiff } from '../comparison/prepare-diffs';
import { markdownBody, removedContent } from '../markup/removed-content';
import { bodyDiffElement, createBodyDiffElement } from '../presentation/ui/body-diff/elements';
import { type BlockRange, changedBlocks } from './block-diff';
import { classes } from './content';
import { applyListDiff } from './render-list-diff';
import { applyInlineDiff } from './render-text-diff';

interface Block extends BlockRange {
	node: Element;
}

function block(node: Element, start: number, end: number): Block {
	return { node, start, end };
}

function readBlocks(parent: Root | Element, lineOffset: number): Block[] {
	return parent.children.flatMap((node) => {
		if (node.type !== 'element') return [];
		// Include Starlight's anchor link in the same decoration as the heading.
		const heading =
			classes(node).includes('sl-heading-wrapper') &&
			node.children.find((child) => child.type === 'element' && /^h[1-6]$/.test(child.tagName));
		const marker = heading && heading.type === 'element' ? heading : node;
		const lines = String(marker.properties.dataSlLines).match(/^(\d+)-(\d+)$/);
		if (!lines) return readBlocks(node, lineOffset);
		return [block(node, Number(lines[1]) + lineOffset, Number(lines[2]) + lineOffset)];
	});
}

function previousBlocks(before: string): Block[] {
	return markdownBody(before).children.flatMap((node) =>
		node.type === 'element' && node.position
			? [block(node, node.position.start.line, node.position.end.line)]
			: [],
	);
}

function decorate(root: Root, diff: Exclude<BodyDiff, string>) {
	const current = readBlocks(root, diff.lineOffset);
	// A complete insertion cannot need text or placement from the old source.
	const standalone =
		current.length > 0 &&
		diff.ranges.every(
			({ oldCount, newStart, newCount }) =>
				!oldCount &&
				current.every(
					({ start, end }) =>
						end < newStart ||
						start >= newStart + newCount ||
						(start >= newStart && end < newStart + newCount),
				),
		);
	const previous = standalone ? [] : previousBlocks(diff.before);
	// A legacy MarkdownContent slot can supply one paragraph directly, without a processor.
	const only = root.children.filter((child) => child.type === 'element');
	if (
		!current.length &&
		only.length === 1 &&
		only[0].tagName === 'p' &&
		previous.length === 1 &&
		previous[0].node.tagName === 'p'
	) {
		current.push({ ...previous[0], node: only[0] });
	}
	// If the renderer replaced the entire body, there is no reliable insertion point.
	if (!current.length && only.length) return false;
	const additions = new Set<Element>();
	const insertions = new Map<Element | undefined, Element[]>();
	function insert(anchor: Element | undefined, node: Element) {
		const elements = insertions.get(anchor) ?? [];
		elements.push(node);
		insertions.set(anchor, elements);
	}
	let edited = false;
	for (const { before, after, next } of changedBlocks(previous, current, diff.ranges)) {
		if (before.length === 1 && after.length === 1) {
			const old = before[0].node;
			const node = after[0].node;
			if (old.tagName === 'p' && node.tagName === 'p') {
				const result = applyInlineDiff(node, old);
				if (result !== 'block') {
					edited ||= result === 'inline';
					continue;
				}
			}
			if (old.tagName === node.tagName && (node.tagName === 'ol' || node.tagName === 'ul')) {
				const { changed, note } = applyListDiff(node, old);
				if (note) insert(node, note);
				edited ||= changed;
				continue;
			}
		}
		if (before.length) {
			const content = before.flatMap((block) => removedContent(block.node));
			insert(
				(after[0] ?? next)?.node,
				createBodyDiffElement(bodyDiffElement.removedBlock, content),
			);
		}
		for (const block of after) additions.add(block.node);
	}
	if (!insertions.size && !additions.size) return edited;
	root.children = applyBlockChanges(root.children, insertions, additions);
	root.children.push(...(insertions.get(undefined) ?? []));
	return true;
}

// Group adjacent additions at their original nesting depth, even inside MDX components.
function applyBlockChanges<T extends RootContent>(
	children: T[],
	insertions: Map<Element | undefined, Element[]>,
	additions: Set<Element>,
): (T | Element)[] {
	const output: (T | Element)[] = [];
	let added: Element | undefined;
	for (const node of children) {
		if (node.type === 'element') {
			const inserted = insertions.get(node);
			if (inserted) {
				output.push(...inserted);
				added = undefined;
			}
			if (additions.has(node)) {
				if (!added) {
					added = createBodyDiffElement(bodyDiffElement.addedWrapper, []);
					output.push(added);
				}
				added.children.push(node);
				continue;
			}
			node.children = applyBlockChanges(node.children, insertions, additions);
		}
		if (added && node.type === 'text' && !node.value.trim()) added.children.push(node);
		else {
			added = undefined;
			output.push(node);
		}
	}
	return output;
}

export function renderBodyDiff(html: string, diff: BodyDiff): string {
	if (diff === 'new-page') {
		if (!html.trim()) return html;
		// Only this slot is trusted markup. Old Markdown always passes through removedContent.
		return toHtml(
			createBodyDiffElement(bodyDiffElement.addedWrapper, [{ type: 'raw', value: html }]),
			{ allowDangerousHtml: true },
		);
	}
	if (!diff.ranges.length) return html;
	const root = htmlToHast(html, { fragment: true });
	if (root.type !== 'root') throw new Error('Expected an HTML fragment');
	return decorate(root, diff) ? toHtml(root, { allowDangerousHtml: true }) : html;
}
