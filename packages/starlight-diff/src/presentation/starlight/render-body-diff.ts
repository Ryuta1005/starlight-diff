import { diffArrays, diffWordsWithSpace } from 'diff';
import type { Element, ElementContent, Root, RootContent } from 'hast';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import type { BodyDiff } from '../../comparison/domain/plan-body-diff.js';
import {
	ascendingListStart,
	blockSignature,
	normalizeQuotes,
	text,
} from '../../markup/block-signature.js';
import { removedContent } from './render-deleted-markdown.js';

function classes(node: Element): string[] {
	const value = node.properties.className;
	return Array.isArray(value) ? value.map(String) : [];
}

function descendants(node: Element, match: (node: Element) => boolean): Element[] {
	if (match(node)) return [node];
	return node.children.flatMap((child) =>
		child.type === 'element' ? descendants(child, match) : [],
	);
}

function signature(node: Element): string {
	const names = classes(node);
	if (names.includes('sl-heading-wrapper')) {
		const heading = node.children.find(
			(child) => child.type === 'element' && /^h[1-6]$/.test(child.tagName),
		);
		if (heading?.type === 'element') return signature(heading);
	}
	if (names.includes('expressive-code')) {
		const lines = descendants(node, (child) => classes(child).includes('ec-line'));
		return `pre:${lines
			.map((line) => text(descendants(line, (child) => classes(child).includes('code'))[0] ?? line))
			.join('\n')
			.trimEnd()}`;
	}
	return blockSignature(node);
}

function element(
	tagName: string,
	className: string,
	children: ElementContent[],
	toggleKind?: string,
): Element {
	return {
		type: 'element',
		tagName,
		properties: {
			className: [className],
			...(toggleKind === undefined ? {} : { dataStarlightDiffToggle: toggleKind }),
		},
		children,
	};
}

// Rewrites the rendered paragraph in place against the old one's text, because the rendered
// text, not the source, is what the reader sees. Returns false when nothing differs.
function applyInlineDiff(current: Element, previous: Element) {
	const oldText = text(previous);
	let oldOffset = 0;
	const parts = diffWordsWithSpace(normalizeQuotes(oldText), normalizeQuotes(text(current))).map(
		(part) => {
			const value = part.removed
				? oldText.slice(oldOffset, oldOffset + part.value.length)
				: part.value;
			if (!part.added) oldOffset += part.value.length;
			return { ...part, value };
		},
	);
	if (parts.every((part) => !part.added && !part.removed)) return false;
	let index = 0;
	let consumed = 0;
	let last: ElementContent[] | undefined;
	function rewrite(parent: Element) {
		const result: ElementContent[] = [];
		for (const child of parent.children) {
			if (child.type !== 'text') {
				if (child.type === 'element' && child.tagName !== 'img') rewrite(child);
				result.push(child);
				continue;
			}
			let offset = 0;
			while (offset < child.value.length && index < parts.length) {
				const part = parts[index];
				if (part.removed) {
					result.push(
						element(
							'del',
							'starlight-diff-inline-removed',
							[{ type: 'text', value: part.value }],
							'inline-removed',
						),
					);
					index++;
					continue;
				}
				const length = Math.min(child.value.length - offset, part.value.length - consumed);
				const chunk = { type: 'text' as const, value: child.value.slice(offset, offset + length) };
				result.push(
					part.added
						? element('ins', 'starlight-diff-inline-added', [chunk], 'inline-added')
						: chunk,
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
	if (descendants(current, (node) => node.tagName === 'img').length) return false;
	rewrite(current);
	for (const part of parts.slice(index)) {
		if (part.removed)
			(last ?? current.children).push(
				element(
					'del',
					'starlight-diff-inline-removed',
					[{ type: 'text', value: part.value }],
					'inline-removed',
				),
			);
	}
	return true;
}

// Matches the rendered list items to the old ones and marks removed and added items in place.
// Returns false when no item differs.
function applyListDiff(current: Element, previous: Element) {
	const items = (list: Element) =>
		list.children.filter(
			(child): child is Element => child.type === 'element' && child.tagName === 'li',
		);
	const oldItems = items(previous);
	const newItems = items(current);
	const edits = diffArrays(oldItems, newItems, {
		comparator: (a, b) => signature(a) === signature(b),
	});
	if (edits.every(({ added, removed }) => !added && !removed)) return false;
	if (current.tagName === 'ol' && edits.some(({ removed }) => removed)) {
		// Keep the current numbering when historical items are inserted into the list.
		const step = current.properties.reversed ? -1 : 1;
		let number = Number(current.properties.start ?? (step < 0 ? newItems.length : 1));
		for (const item of newItems) {
			const originalValue = item.properties.value;
			item.properties.dataStarlightDiffOriginalValue =
				originalValue === undefined ? '' : String(originalValue);
			item.properties.dataStarlightDiffOriginalValuePresent =
				originalValue === undefined ? 'false' : 'true';
			if (item.properties.dataStarlightDiffToggle === undefined)
				item.properties.dataStarlightDiffToggle = 'list-item';
			number = Number(item.properties.value ?? number);
			item.properties.value = String(number);
			number += step;
		}
	}
	let offset = 0;
	current.children = edits.flatMap(({ added, removed, value }) => {
		if (removed)
			return value.map((item) =>
				element(
					'li',
					'starlight-diff-removed',
					item.children.flatMap(removedContent),
					'removed-item',
				),
			);
		const nodes = newItems.slice(offset, offset + value.length);
		offset += value.length;
		if (added)
			for (const node of nodes) {
				node.properties.className = [...classes(node), 'starlight-diff-added'];
				node.properties.dataStarlightDiffToggle = 'added-item';
			}
		return nodes;
	});
	return true;
}

type PlannedEdit = Extract<BodyDiff<Element>, object>['edited'][number][1];

// Maps each planned block to the rendered top-level node with the same signature, in order.
// A block with no counterpart, such as one another plugin removed, stays undecorated:
// the current body is shown as rendered rather than guessing where the change belongs.
function locateBlocks(root: Root, blockSignatures: string[]): Map<number, number> {
	const elements = root.children.flatMap((node, index) =>
		node.type === 'element' ? [{ node, index }] : [],
	);
	const rootIndexByBlock = new Map<number, number>();
	let cursor = 0;
	for (const [blockIndex, key] of blockSignatures.entries()) {
		const found = elements.findIndex(
			({ node }, candidate) => candidate >= cursor && signature(node) === key,
		);
		if (found < 0) continue;
		rootIndexByBlock.set(blockIndex, elements[found].index);
		cursor = found + 1;
	}
	return rootIndexByBlock;
}

// Removed blocks go before the first located block at or after their anchor, or at the end.
function placeDeletions(
	deleted: Extract<BodyDiff<Element>, object>['deleted'],
	rootIndexByBlock: Map<number, number>,
	rootLength: number,
): Map<number, ElementContent[]> {
	const located = [...rootIndexByBlock];
	const insertions = new Map<number, ElementContent[]>();
	for (const deletion of deleted) {
		const anchor = located.find(([blockIndex]) => blockIndex >= deletion.anchor)?.[1] ?? rootLength;
		const siblings = insertions.get(anchor) ?? [];
		siblings.push(...deletion.nodes.flatMap(removedContent));
		insertions.set(anchor, siblings);
	}
	return insertions;
}

function listStartChange(before: number, after: number): Element {
	const change = element(
		'span',
		'starlight-diff-list-start-change',
		[
			element('del', 'starlight-diff-inline-removed', [{ type: 'text', value: `${before} →` }]),
			element('ins', 'starlight-diff-inline-added', [{ type: 'text', value: String(after) }]),
		],
		'list-start-change',
	);
	change.properties.dataPagefindIgnore = true;
	return change;
}

// Another plugin may renumber the rendered list, so the note is shown only while the
// rendered start still matches the planned one.
function plannedListStartChange(
	node: Element,
	edit: Extract<PlannedEdit, { kind: 'list-start' }>,
): Element | undefined {
	if (ascendingListStart(node) !== edit.after) return;
	return listStartChange(edit.before, edit.after);
}

export function renderBodyDiff(html: string, diff: BodyDiff<Element>): string {
	if (diff === 'new-page')
		return html.trim()
			? `<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">${html}</div>`
			: html;
	const root = fromHtml(html, { fragment: true });
	const rootIndexByBlock = locateBlocks(root, diff.blocks);
	const additions = new Set(diff.added.map((index) => rootIndexByBlock.get(index)));
	const edits = new Map(diff.edited.map(([index, edit]) => [rootIndexByBlock.get(index), edit]));
	const insertions = placeDeletions(diff.deleted, rootIndexByBlock, root.children.length);
	let changed = insertions.size > 0;
	const output: RootContent[] = [];
	let added: Element | undefined;
	for (let index = 0; index <= root.children.length; index++) {
		const deleted = insertions.get(index);
		if (deleted) {
			added = undefined;
			const block = element('div', 'starlight-diff-removed', deleted, 'removed-block');
			block.properties.dataPagefindIgnore = true;
			output.push(block);
		}
		const node = root.children[index];
		if (!node) break;
		const edit = edits.get(index);
		if (edit && node.type === 'element') {
			if (edit.kind === 'list-start') {
				const note = plannedListStartChange(node, edit);
				if (note) {
					output.push(note);
					changed = true;
				}
			} else {
				const applyEdit = edit.kind === 'paragraph' ? applyInlineDiff : applyListDiff;
				changed = applyEdit(node, edit.before) || changed;
			}
		}
		if (node.type === 'element' && additions.has(index)) {
			if (!added) {
				added = element('div', 'starlight-diff-added', [], 'added-wrapper');
				output.push(added);
			}
			changed = true;
			added.children.push(node);
		} else if (added && node.type === 'text' && !node.value.trim()) {
			added.children.push(node);
		} else {
			added = undefined;
			output.push(node);
		}
	}
	// Script and style nodes already belong to the current, rendered Starlight slot.
	return changed ? toHtml({ type: 'root', children: output }, { allowDangerousHtml: true }) : html;
}
