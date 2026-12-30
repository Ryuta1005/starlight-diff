import type { Element, Root } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { htmlToHast } from 'satteri';
import type { BodyDiff, ChangeRange } from '../comparison/prepare-diffs';
import { markdownBody, removedContent } from '../markup/removed-content';

import { type BlockRange, changedBlocks } from './block-diff';
import { applyInlineDiff } from './render-text-diff';

interface Block extends BlockRange {
	node: Element;
	parent: Root | Element;
}

function classes(node: Element) {
	const value = node.properties.className;
	return Array.isArray(value) ? value : [];
}

function positioned(
	parent: Root | Element,
	node: Element,
	lineOffset: number,
	marker = node,
): Block | undefined {
	const lines = String(marker.properties.dataSlLines).match(/^(\d+)-(\d+)$/);
	if (!lines) return;
	const start = Number(lines[1]);
	const end = Number(lines[2]);
	if (start < 1 || end < start || !Number.isSafeInteger(end)) return;
	return { parent, node, start: start + lineOffset, end: end + lineOffset };
}

function readBlocks(parent: Root | Element, lineOffset: number): Block[] {
	return parent.children.flatMap((node) => {
		if (node.type !== 'element') return [];
		// Include Starlight's anchor link in the same decoration as the heading.
		const heading =
			classes(node).includes('sl-heading-wrapper') &&
			node.children.find((child) => child.type === 'element' && /^h[1-6]$/.test(child.tagName));
		const marker = heading && heading.type === 'element' ? heading : node;
		const block = positioned(parent, node, lineOffset, marker);
		return block ? [block] : readBlocks(node, lineOffset);
	});
}

function previousBlocks(before: string): Block[] {
	const parent = markdownBody(before);
	return parent.children.flatMap((node) =>
		node.type === 'element' && node.position
			? [{ parent, node, start: node.position.start.line, end: node.position.end.line }]
			: [],
	);
}

// Markdown assigns continuation lines and nested lists to their parent li.
// Only blank separators lie between the ranges of consecutive direct items.
function addedItems(list: Element, ranges: ChangeRange[], lineOffset: number) {
	if (ranges.some((range) => range.oldCount)) return [];
	const additions: Element[] = [];
	for (const item of list.children) {
		if (item.type !== 'element') continue;
		const block = positioned(list, item, lineOffset);
		if (item.tagName !== 'li' || !block) return [];
		const range = ranges.find(
			({ newStart, newCount }) => block.start < newStart + newCount && block.end >= newStart,
		);
		if (!range) continue;
		if (block.start < range.newStart || block.end >= range.newStart + range.newCount) return [];
		additions.push(item);
	}
	return additions;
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
		current.push({ ...previous[0], parent: root, node: only[0] });
	}
	// If the renderer replaced the entire body, there is no reliable insertion point.
	if (!current.length && only.length) return false;
	let edited = false;
	let removal: { anchor: Block | undefined; node: Element } | undefined;
	for (const { before, after, next, ranges } of changedBlocks(previous, current, diff.ranges)) {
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
				const items = addedItems(node, ranges, diff.lineOffset);
				if (items.length) {
					for (const item of items) markAdded(item);
					edited = true;
					continue;
				}
			}
		}
		if (before.length) {
			// Separate hunks at one position must leave only one hidden sibling between headings.
			const anchor = after[0] ?? next;
			if (!removal || removal.anchor !== anchor) {
				removal = { anchor, node: insertRemoval(root, anchor) };
			}
			for (const block of before) removal.node.children.push(...removedContent(block.node));
		}
		for (const block of after) markAdded(block.node);
		edited = true;
	}
	return edited;
}

function insertRemoval(root: Root, anchor: Block | undefined) {
	const removed: Element = {
		type: 'element',
		tagName: 'div',
		properties: { className: ['starlight-diff-removed'], dataPagefindIgnore: true },
		children: [],
	};
	if (anchor) {
		const siblings = anchor.parent.children;
		siblings.splice(siblings.indexOf(anchor.node), 0, removed);
	} else root.children.push(removed);
	return removed;
}

function markAdded(node: Element) {
	node.properties.className = [...classes(node), 'starlight-diff-added'];
}

export function renderBodyDiff(html: string, diff: BodyDiff): string {
	// Mark the slot at the end to leave its first element and spacing intact.
	if (diff === 'new-page')
		return html.trim() ? `${html}<span hidden data-starlight-diff-new></span>` : html;
	if (!diff.ranges.length) return html;
	const root = htmlToHast(html, { fragment: true });
	if (root.type !== 'root') throw new Error('Expected an HTML fragment');
	return decorate(root, diff) ? toHtml(root, { allowDangerousHtml: true }) : html;
}
