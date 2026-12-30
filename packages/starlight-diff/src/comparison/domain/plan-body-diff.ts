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

// Length of the words both texts keep. Whitespace is excluded so spacing alone is not similarity.
function sharedWordLength(oldText: string, currentText: string) {
	return diffWordsWithSpace(oldText, currentText)
		.filter((part) => !part.added && !part.removed)
		.reduce((length, part) => length + part.value.trim().length, 0);
}

function sharesMostText(before: SourceBlock<unknown>, after: SourceBlock<unknown>) {
	const longerLength = Math.max(before.text.length, after.text.length);
	return sharedWordLength(before.text, after.text) * 2 > longerLength;
}

type PairingRule = (
	before: SourceBlock<unknown>,
	after: SourceBlock<unknown>,
	isSoleReplacement: boolean,
) => boolean;

// Lists have no words to compare, so only their position can justify pairing them.
const pairsOnlyAsSoleReplacement: PairingRule = (_before, _after, isSoleReplacement) =>
	isSoleReplacement;

// When a removed and an added block of the same kind are the same block edited rather than
// a deletion plus an insertion. A sole replacement is trusted by position; a paragraph can
// also be paired by shared text. Kinds without a diff, such as code, are never paired.
const pairingRules: Record<SourceBlock<unknown>['kind'], PairingRule> = {
	// A markup-only edit has no words to highlight, so it needs the block diff.
	paragraph: (before, after, isSoleReplacement) =>
		before.text !== after.text && (isSoleReplacement || sharesMostText(before, after)),
	'ordered-list': pairsOnlyAsSoleReplacement,
	'unordered-list': pairsOnlyAsSoleReplacement,
	other: () => false,
};

function canPairAsEdit(
	before: SourceBlock<unknown>,
	after: SourceBlock<unknown>,
	isSoleReplacement: boolean,
) {
	return before.kind === after.kind && pairingRules[before.kind](before, after, isSoleReplacement);
}

// A list whose items are unchanged differs only in its start number.
function listStartChange(before: SourceBlock<unknown>, after: SourceBlock<unknown>) {
	if (before.signature !== after.signature) return;
	const { listStart: oldStart } = before;
	const { listStart: newStart } = after;
	if (oldStart === undefined || newStart === undefined || oldStart === newStart) return;
	return { kind: 'list-start' as const, before: oldStart, after: newStart };
}

function blockEdit<Node>(
	before: SourceBlock<Node>,
	after: SourceBlock<Node>,
	isSoleReplacement: boolean,
): BlockEdit<Node> | undefined {
	if (!canPairAsEdit(before, after, isSoleReplacement)) return;
	if (before.kind === 'paragraph') return { kind: 'paragraph', before: before.node };
	return listStartChange(before, after) ?? { kind: 'list', before: before.node };
}

// Pair edits from both ends of a changed range. Unpaired blocks are insertions or deletions.
function recordBlockChanges<Node>(
	plan: BlockDiff<Node>,
	start: number,
	removed: SourceBlock<Node>[],
	added: SourceBlock<Node>[],
) {
	// Indices into the current blocks; the unpaired added blocks lie in [firstUnpaired, endUnpaired).
	let firstUnpaired = start;
	let endUnpaired = start + added.length;
	while (removed.length && added.length) {
		const isSoleReplacement = removed.length === 1 && added.length === 1;
		const front = blockEdit(removed[0], added[0], isSoleReplacement);
		if (front) {
			plan.edited.push([firstUnpaired++, front]);
			removed.shift();
			added.shift();
			continue;
		}
		const back = blockEdit(removed[removed.length - 1], added[added.length - 1], isSoleReplacement);
		if (!back) break;
		plan.edited.push([--endUnpaired, back]);
		removed.pop();
		added.pop();
	}
	if (removed.length)
		plan.deleted.push({ anchor: firstUnpaired, nodes: removed.map((block) => block.node) });
	for (let index = firstUnpaired; index < endUnpaired; index++) plan.added.push(index);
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
