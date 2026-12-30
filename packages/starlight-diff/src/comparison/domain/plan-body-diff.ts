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

function isList(kind: SourceBlock<unknown>['kind']) {
	return kind === 'unordered-list' || kind === 'ordered-list';
}

// Length of the words both texts keep. Whitespace is excluded so spacing alone is not similarity.
function sharedWordLength(oldText: string, currentText: string) {
	return diffWordsWithSpace(oldText, currentText)
		.filter((part) => !part.added && !part.removed)
		.reduce((length, part) => length + part.value.trim().length, 0);
}

// An edit pairs a removed block with an added block. Only a sole replacement is paired
// without further evidence; otherwise the two blocks must share more than half of their text.
function blockEdit<Node>(
	before: SourceBlock<Node>,
	after: SourceBlock<Node>,
	isSoleReplacement: boolean,
): BlockEdit<Node> | undefined {
	if (before.kind !== after.kind) return;
	if (isList(before.kind)) {
		if (!isSoleReplacement) return;
		const itemsUnchanged = before.signature === after.signature;
		const oldStart = before.listStart;
		const newStart = after.listStart;
		if (itemsUnchanged && oldStart !== undefined && newStart !== undefined && oldStart !== newStart)
			return { kind: 'list-start', before: oldStart, after: newStart };
		return { kind: 'list', before: before.node };
	}
	if (before.kind !== 'paragraph') return;
	// A markup-only edit needs the block diff because there are no words to highlight.
	if (before.text === after.text) return;
	if (isSoleReplacement) return { kind: 'paragraph', before: before.node };
	const longerLength = Math.max(before.text.length, after.text.length);
	if (sharedWordLength(before.text, after.text) * 2 > longerLength)
		return { kind: 'paragraph', before: before.node };
}

// Pair edits from both ends of a changed range. Unpaired blocks are insertions or deletions.
// `unpaired` keeps the offsets of blocks not yet paired; `first` is inclusive and `end` exclusive.
function recordBlockChanges<Node>(
	plan: BlockDiff<Node>,
	newStart: number,
	removed: SourceBlock<Node>[],
	added: SourceBlock<Node>[],
) {
	const unpaired = {
		removed: { first: 0, end: removed.length },
		added: { first: 0, end: added.length },
	};
	const remaining = (side: { first: number; end: number }) => side.end - side.first;
	while (remaining(unpaired.removed) && remaining(unpaired.added)) {
		const isSoleReplacement = remaining(unpaired.removed) === 1 && remaining(unpaired.added) === 1;
		const front = blockEdit(
			removed[unpaired.removed.first],
			added[unpaired.added.first],
			isSoleReplacement,
		);
		if (front) {
			plan.edited.push([newStart + unpaired.added.first, front]);
			unpaired.removed.first++;
			unpaired.added.first++;
			continue;
		}
		const back = blockEdit(
			removed[unpaired.removed.end - 1],
			added[unpaired.added.end - 1],
			isSoleReplacement,
		);
		if (!back) break;
		unpaired.removed.end--;
		unpaired.added.end--;
		plan.edited.push([newStart + unpaired.added.end, back]);
	}
	const unpairedRemoved = removed.slice(unpaired.removed.first, unpaired.removed.end);
	if (unpairedRemoved.length)
		plan.deleted.push({
			anchor: newStart + unpaired.added.first,
			nodes: unpairedRemoved.map((block) => block.node),
		});
	for (let index = unpaired.added.first; index < unpaired.added.end; index++)
		plan.added.push(newStart + index);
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
