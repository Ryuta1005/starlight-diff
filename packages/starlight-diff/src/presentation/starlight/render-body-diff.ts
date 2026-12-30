import { diffArrays, diffWordsWithSpace } from 'diff';
import type { Element, ElementContent, RootContent } from 'hast';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import type { BodyDiff } from '../../comparison/domain/plan-body-diff.js';
import { blockSignature, normalizeQuotes, text } from '../../markup/block-signature.js';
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

function inlineDiff(current: Element, previous: Element) {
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

type ListDiff = { changed: boolean; startChange?: [number, number] };

function listDiff(current: Element, previous: Element): ListDiff {
	const items = (list: Element) =>
		list.children.filter(
			(child): child is Element => child.type === 'element' && child.tagName === 'li',
		);
	const oldItems = items(previous);
	const newItems = items(current);
	const edits = diffArrays(oldItems, newItems, {
		comparator: (a, b) => signature(a) === signature(b),
	});
	const itemsUnchanged = edits.every(({ added, removed }) => !added && !removed);
	if (itemsUnchanged) {
		const hasNumberedItems = current.tagName === 'ol' && newItems.length > 0;
		const isAscending =
			current.properties.reversed === undefined && previous.properties.reversed === undefined;
		const hasExplicitFirstNumber =
			oldItems[0]?.properties.value !== undefined || newItems[0]?.properties.value !== undefined;
		const before = Number(previous.properties.start ?? 1);
		const after = Number(current.properties.start ?? 1);
		const startChanged =
			hasNumberedItems && isAscending && !hasExplicitFirstNumber && before !== after;
		return startChanged ? { changed: true, startChange: [before, after] } : { changed: false };
	}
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
	return { changed: true };
}

export function renderBodyDiff(html: string, diff: BodyDiff<Element>): string {
	if (diff === 'new-page')
		return html.trim()
			? `<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">${html}</div>`
			: html;
	const root = fromHtml(html, { fragment: true });
	const elements = root.children.flatMap((node, index) =>
		node.type === 'element' ? [{ node, index }] : [],
	);
	const indices = new Map<number, number>();
	let cursor = 0;
	for (const [index, key] of diff.blocks.entries()) {
		const found = elements.findIndex(
			({ node }, candidate) => candidate >= cursor && signature(node) === key,
		);
		if (found < 0) continue;
		indices.set(index, elements[found].index);
		cursor = found + 1;
	}
	const additions = new Set(diff.added.map((index) => indices.get(index)));
	const insertions = new Map<number, ElementContent[]>();
	const listStartChanges = new Map<number, [number, number]>();
	for (const deletion of diff.deleted) {
		const anchor =
			[...indices].find(([index]) => index >= deletion.anchor)?.[1] ?? root.children.length;
		const siblings = insertions.get(anchor) ?? [];
		siblings.push(...deletion.nodes.flatMap(removedContent));
		insertions.set(anchor, siblings);
	}
	let changed = insertions.size > 0;
	for (const [index, edit] of diff.edited) {
		const current = root.children[indices.get(index) ?? -1];
		if (current?.type !== 'element') continue;
		if (edit.kind === 'paragraph') changed = inlineDiff(current, edit.before) || changed;
		else {
			const result = listDiff(current, edit.before);
			if (result.startChange) listStartChanges.set(indices.get(index) ?? -1, result.startChange);
			changed = result.changed || changed;
		}
	}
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
		const startChange = listStartChanges.get(index);
		if (startChange) {
			const [before, after] = startChange;
			const marker = element('span', 'starlight-diff-list-start-change', [
				element(
					'del',
					'starlight-diff-inline-removed',
					[{ type: 'text', value: `${before} →` }],
					'inline-removed',
				),
				element(
					'ins',
					'starlight-diff-inline-added',
					[{ type: 'text', value: String(after) }],
					'inline-added',
				),
			]);
			marker.properties.dataPagefindIgnore = true;
			output.push(marker);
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
