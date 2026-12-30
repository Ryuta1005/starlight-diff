import { diffArrays, diffWordsWithSpace } from 'diff';
import { collectLineChanges } from './line-diff.js';

// The original node travels with a deletion or edit so the renderer can recover its markup.
export interface SourceBlock<Node> {
	start: number;
	end: number;
	kind: 'paragraph' | 'ordered-list' | 'unordered-list' | 'other';
	text: string;
	comparisonKey: string;
	signature: string;
	listStart?: number;
	node: Node;
}

type BlockEdit<Node> =
	| { kind: 'paragraph' | 'list'; before: Node }
	| { kind: 'list-start'; before: number; after: number };

interface BlockDiff<Node> {
	blocks: string[];
	added: number[];
	deleted: { anchor: number; nodes: Node[] }[];
	edited: [number, BlockEdit<Node>][];
}

export type BodyDiff<Node> = 'new-page' | BlockDiff<Node>;

function blockEdit<Node>(
	before: SourceBlock<Node>,
	after: SourceBlock<Node>,
	single: boolean,
): BlockEdit<Node> | undefined {
	if (before.kind !== after.kind) return;
	if (before.kind === 'unordered-list' || before.kind === 'ordered-list') {
		if (!single) return;
		const itemsUnchanged = before.signature === after.signature;
		const oldStart = before.listStart;
		const newStart = after.listStart;
		if (itemsUnchanged && oldStart !== undefined && newStart !== undefined && oldStart !== newStart)
			return { kind: 'list-start', before: oldStart, after: newStart };
		return { kind: 'list', before: before.node };
	}
	if (before.kind !== 'paragraph') return;
	const oldText = before.text;
	const currentText = after.text;
	// A markup-only edit needs the block diff because there are no words to highlight.
	if (oldText === currentText) return;
	if (single) return { kind: 'paragraph', before: before.node };
	const common = diffWordsWithSpace(oldText, currentText)
		.filter((part) => !part.added && !part.removed)
		.reduce((length, part) => length + part.value.trim().length, 0);
	if (common > Math.max(oldText.length, currentText.length) / 2)
		return { kind: 'paragraph', before: before.node };
}

// Pair edits from both ends of a changed range. Unpaired blocks are insertions or deletions.
function recordBlockChanges<Node>(
	plan: BlockDiff<Node>,
	start: number,
	removed: SourceBlock<Node>[],
	added: SourceBlock<Node>[],
) {
	let beginning = start;
	let end = start + added.length;
	while (removed.length && added.length) {
		const single = removed.length === 1 && added.length === 1;
		const first = blockEdit(removed[0], added[0], single);
		if (first) {
			plan.edited.push([beginning++, first]);
			removed.shift();
			added.shift();
			continue;
		}
		const last = blockEdit(removed[removed.length - 1], added[added.length - 1], single);
		if (!last) break;
		plan.edited.push([--end, last]);
		removed.pop();
		added.pop();
	}
	if (removed.length)
		plan.deleted.push({ anchor: beginning, nodes: removed.map((block) => block.node) });
	for (let addedIndex = beginning; addedIndex < end; addedIndex++) plan.added.push(addedIndex);
}

function overlapsLines<Node>(blocks: SourceBlock<Node>[], start: number, count: number) {
	return count > 0 && blocks.some((block) => block.start < start + count && block.end >= start);
}

export function planBodyDiff<Node>(
	before: string | undefined,
	after: string,
	readBlocks: (source: string) => SourceBlock<Node>[],
): BodyDiff<Node> | undefined {
	if (before === undefined) return 'new-page';
	const changes = collectLineChanges(before, after);
	if (!changes.length) return;
	const previous = readBlocks(before);
	const current = readBlocks(after);
	// A line diff can align unrelated blank lines or code fences. Use unchanged
	// rendered blocks as anchors before classifying the affected body blocks.
	const edits = diffArrays(
		previous.map((block) => block.comparisonKey),
		current.map((block) => block.comparisonKey),
	);
	const plan: BlockDiff<Node> = {
		blocks: current.map((block) => block.signature),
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
		// Repeated lines can align with another block. A whole-block addition or deletion
		// is already established by the block comparison.
		if (
			removed.length &&
			added.length &&
			!changes.some(
				(change) =>
					overlapsLines(removed, change.oldStart, change.oldCount) ||
					overlapsLines(added, change.newStart, change.newCount),
			)
		)
			continue;

		recordBlockChanges(plan, newStart, removed, added);
	}
	if (plan.added.length || plan.deleted.length || plan.edited.length) return plan;
}
