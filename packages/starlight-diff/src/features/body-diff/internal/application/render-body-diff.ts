import type { Element, Root } from 'hast';
import { toHtml } from 'hast-util-to-html';
import { htmlToHast } from 'satteri';
import {
	type ChangeRange,
	ChangeType,
	type Document,
	LineRange,
	type ModifiedDocumentChange,
} from '../../../../domain/document/api';
import { lineOffset, markdownBody, removedContent } from '../../../../shared/markup/api';
import { changedBlocks, completeAdditions } from '../domain/find-changed-blocks';
import { applyInlineDiff } from './apply-inline-diff';

interface Block {
	range: LineRange;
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
	const range = LineRange.fromClosed(Number(lines[1]), Number(lines[2]));
	if (!range) return;
	const positionedRange = LineRange.create(range.start + lineOffset, range.end + lineOffset);
	if (!positionedRange) return;
	return {
		parent,
		node,
		range: positionedRange,
	};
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
	return parent.children.flatMap((node) => {
		if (node.type !== 'element' || !node.position) return [];
		const range = LineRange.fromClosed(node.position.start.line, node.position.end.line);
		return range ? [{ parent, node, range }] : [];
	});
}

// Markdown assigns continuation lines and nested lists to their parent li.
// Only blank separators lie between the ranges of consecutive direct items.
function addedItems(list: Element, ranges: readonly ChangeRange[], lineOffset: number) {
	const items: Block[] = [];
	for (const item of list.children) {
		if (item.type !== 'element') continue;
		const block = positioned(list, item, lineOffset);
		if (item.tagName !== 'li' || !block) return [];
		items.push(block);
	}
	return completeAdditions(items, ranges) ?? [];
}

function decorate(root: Root, change: ModifiedDocumentChange, currentLineOffset: number) {
	const current = readBlocks(root, currentLineOffset);
	if (current.length) {
		const additions = completeAdditions(current, change.ranges);
		if (additions.length) {
			for (const block of additions) markAdded(block.node);
			return true;
		}
	}
	const previous = previousBlocks(change.before);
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
	for (const { before, after, next, ranges } of changedBlocks(previous, current, change.ranges)) {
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
				const items = addedItems(node, ranges, currentLineOffset);
				if (items.length) {
					for (const item of items) markAdded(item.node);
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

export function renderBodyDiff(html: string, document: Document): string {
	const change = document.getDocumentChange();
	if (!change) return html;
	// Mark the slot at the end to leave its first element and spacing intact.
	if (change.type === ChangeType.Added)
		return html.trim() ? `${html}<span hidden data-starlight-diff-new></span>` : html;
	if (change.type === ChangeType.Deleted) return html;
	const root = htmlToHast(html, { fragment: true });
	if (root.type !== 'root') throw new Error('Expected an HTML fragment');
	return decorate(root, change, lineOffset(document.path, change.after))
		? toHtml(root, { allowDangerousHtml: true })
		: html;
}
