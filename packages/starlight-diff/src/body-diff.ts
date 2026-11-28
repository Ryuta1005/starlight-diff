import { diffArrays, diffWordsWithSpace } from 'diff';
import type { Element, ElementContent, RootContent } from 'hast';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { toHast } from 'mdast-util-to-hast';
import { gfm } from 'micromark-extension-gfm';
import { collectLineChanges } from './line-diff.js';

interface SourceBlock {
	start: number;
	end: number;
	node: Element;
}

interface BlockEdit {
	kind: 'paragraph' | 'list';
	before: Element;
}

interface BlockDiff {
	blocks: string[];
	added: number[];
	deleted: { anchor: number; nodes: Element[] }[];
	edited: [number, BlockEdit][];
}

export type BodyDiff = 'new-page' | BlockDiff;

function sourceBlocks(source: string): SourceBlock[] {
	// Keep body line numbers aligned with the patch while excluding YAML metadata.
	const body = source.replace(
		/^\uFEFF?---[\t ]*\r?\n[\s\S]*?^---[\t ]*(?=\r?$)/m,
		(match, offset) => (offset === 0 ? match.replace(/[^\r\n]/g, ' ') : match),
	);
	const markdown = fromMarkdown(body, {
		extensions: [gfm()],
		mdastExtensions: [gfmFromMarkdown()],
	});
	const html = toHast(markdown);
	if (html.type !== 'root') return [];
	return html.children.flatMap((node) =>
		node.type === 'element' && node.position
			? [{ node, start: node.position.start.line, end: node.position.end.line }]
			: [],
	);
}

function text(node: RootContent): string {
	if (node.type === 'text') return node.value;
	if (node.type !== 'element') return '';
	if (node.tagName === 'img') return String(node.properties.alt ?? '');
	return node.children.map(text).join('');
}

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

function normalizeQuotes(value: string) {
	return value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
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
	const value = text(node);
	if (node.tagName === 'pre') return `pre:${value.trimEnd()}`;
	return `${node.tagName}:${normalizeQuotes(value).replace(/…/g, '...').replace(/\s+/g, ' ').trim()}`;
}

function comparableBlock(
	before: Element,
	after: Element,
	single: boolean,
): BlockEdit['kind'] | undefined {
	if (before.tagName !== after.tagName) return;
	if (before.tagName === 'ul' || before.tagName === 'ol') return single ? 'list' : undefined;
	if (before.tagName !== 'p') return;
	const oldText = text(before);
	const currentText = text(after);
	// A markup-only edit needs the block diff because there are no words to highlight.
	if (oldText === currentText) return;
	if (single) return 'paragraph';
	const common = diffWordsWithSpace(oldText, currentText)
		.filter((part) => !part.added && !part.removed)
		.reduce((length, part) => length + part.value.trim().length, 0);
	if (common > Math.max(oldText.length, currentText.length) / 2) return 'paragraph';
}

export function planBodyDiff(before: string | undefined, after: string): BodyDiff | undefined {
	if (before === undefined) return 'new-page';
	const changes = collectLineChanges(before, after);
	if (!changes.length) return;
	const previous = sourceBlocks(before);
	const current = sourceBlocks(after);
	// A line diff can align unrelated blank lines or code fences. Use unchanged
	// rendered blocks as anchors before classifying the affected body blocks.
	const edits = diffArrays(
		previous.map((block) => toHtml(block.node)),
		current.map((block) => toHtml(block.node)),
	);
	const plan: BlockDiff = {
		blocks: current.map((block) => signature(block.node)),
		added: [],
		deleted: [],
		edited: [],
	};
	let oldIndex = 0;
	let newIndex = 0;
	for (let index = 0; index < edits.length; index++) {
		const edit = edits[index];
		if (!edit.added && !edit.removed) {
			oldIndex += edit.value.length;
			newIndex += edit.value.length;
			continue;
		}
		const oldStart = oldIndex;
		const newStart = newIndex;
		for (; index < edits.length; index++) {
			const part = edits[index];
			if (part.removed) oldIndex += part.value.length;
			else if (part.added) newIndex += part.value.length;
			else break;
		}
		index--;
		const removed = previous.slice(oldStart, oldIndex);
		const added = current.slice(newStart, newIndex);
		const intersects = (blocks: SourceBlock[], start: number, count: number) =>
			count > 0 && blocks.some((block) => block.start < start + count && block.end >= start);
		// Repeated lines can align with another block. A whole-block addition or deletion
		// is already established by the block comparison.
		if (
			removed.length &&
			added.length &&
			!changes.some(
				(change) =>
					intersects(removed, change.oldStart, change.oldCount) ||
					intersects(added, change.newStart, change.newCount),
			)
		)
			continue;

		let beginning = newStart;
		let end = newIndex;
		while (removed.length && added.length) {
			const single = removed.length === 1 && added.length === 1;
			const firstRemoved = removed[0].node;
			const first = comparableBlock(firstRemoved, added[0].node, single);
			if (first) {
				plan.edited.push([beginning++, { kind: first, before: firstRemoved }]);
				removed.shift();
				added.shift();
				continue;
			}
			const lastRemoved = removed[removed.length - 1].node;
			const last = comparableBlock(lastRemoved, added[added.length - 1].node, single);
			if (!last) break;
			plan.edited.push([--end, { kind: last, before: lastRemoved }]);
			removed.pop();
			added.pop();
		}
		if (removed.length)
			plan.deleted.push({ anchor: beginning, nodes: removed.map((block) => block.node) });
		for (let addedIndex = beginning; addedIndex < end; addedIndex++) plan.added.push(addedIndex);
	}
	if (plan.added.length || plan.deleted.length || plan.edited.length) return plan;
}

function element(tagName: string, className: string, children: ElementContent[]): Element {
	return { type: 'element', tagName, properties: { className: [className] }, children };
}

// Historical markup is inert. Keep formatting, and replace links and images with their readable content.
function removedContent(node: ElementContent): ElementContent[] {
	if (node.type !== 'element') return node.type === 'text' ? [node] : [];
	if (node.tagName === 'img') return [{ type: 'text', value: text(node) }];
	const children = node.children.flatMap(removedContent);
	if (node.tagName === 'a' || node.tagName === 'input') return children;
	return [{ ...node, properties: {}, children }];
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
						element('del', 'starlight-diff-inline-removed', [{ type: 'text', value: part.value }]),
					);
					index++;
					continue;
				}
				const length = Math.min(child.value.length - offset, part.value.length - consumed);
				const chunk = { type: 'text' as const, value: child.value.slice(offset, offset + length) };
				result.push(part.added ? element('ins', 'starlight-diff-inline-added', [chunk]) : chunk);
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
				element('del', 'starlight-diff-inline-removed', [{ type: 'text', value: part.value }]),
			);
	}
	return true;
}

function listDiff(current: Element, previous: Element) {
	const items = (list: Element) =>
		list.children.filter(
			(child): child is Element => child.type === 'element' && child.tagName === 'li',
		);
	const oldItems = items(previous);
	const newItems = items(current);
	const edits = diffArrays(oldItems, newItems, {
		comparator: (a, b) => signature(a) === signature(b),
	});
	if (edits.length === 1 && !edits[0].added && !edits[0].removed) return false;
	if (current.tagName === 'ol' && edits.some(({ removed }) => removed)) {
		// Keep the current numbering when historical items are inserted into the list.
		const step = current.properties.reversed ? -1 : 1;
		let number = Number(current.properties.start ?? (step < 0 ? newItems.length : 1));
		for (const item of newItems) {
			number = Number(item.properties.value ?? number);
			item.properties.value = number;
			number += step;
		}
	}
	let offset = 0;
	current.children = edits.flatMap(({ added, removed, value }) => {
		if (removed)
			return value.map((item) =>
				element('li', 'starlight-diff-removed', item.children.flatMap(removedContent)),
			);
		const nodes = newItems.slice(offset, offset + value.length);
		offset += value.length;
		if (added)
			for (const node of nodes)
				node.properties.className = [...classes(node), 'starlight-diff-added'];
		return nodes;
	});
	return true;
}

export function renderBodyDiff(html: string, diff: BodyDiff): string {
	if (diff === 'new-page')
		return html.trim() ? `<div class="starlight-diff-added">${html}</div>` : html;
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
		changed =
			(edit.kind === 'paragraph'
				? inlineDiff(current, edit.before)
				: listDiff(current, edit.before)) || changed;
	}
	const output: RootContent[] = [];
	let added: Element | undefined;
	for (let index = 0; index <= root.children.length; index++) {
		const deleted = insertions.get(index);
		if (deleted) {
			added = undefined;
			const block = element('div', 'starlight-diff-removed', deleted);
			block.properties.dataPagefindIgnore = true;
			output.push(block);
		}
		const node = root.children[index];
		if (!node) break;
		if (node.type === 'element' && additions.has(index)) {
			if (!added) {
				added = element('div', 'starlight-diff-added', []);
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
