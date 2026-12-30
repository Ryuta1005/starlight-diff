import type { ChangeRange } from '../../comparison/domain/change-range';
import { compareText } from './text-diff';

export interface BlockRange {
	isParagraph: boolean;
	start: number;
	end: number;
}

function overlap<T extends BlockRange>(blocks: T[], start: number, count: number) {
	return blocks.filter((block) => block.start < start + count && block.end >= start);
}

function sharedWordLength(before: string, after: string) {
	return compareText(before, after)
		.filter((part) => !part.added && !part.removed)
		.reduce((length, part) => length + part.value.trim().length, 0);
}

// A hunk can include an insertion or deletion on either side of an edit.
function preferTrailingParagraph<T extends BlockRange>(
	before: T[],
	after: T[],
	paragraphText?: (block: T) => string,
) {
	if (before.length === after.length) return false;
	const oldLast = before.at(-1);
	const newLast = after.at(-1);
	if (!oldLast?.isParagraph || !newLast?.isParagraph) return false;
	if (before[0].isParagraph !== after[0].isParagraph) return true;
	if (!before[0].isParagraph || !paragraphText) return false;
	return (
		sharedWordLength(paragraphText(oldLast), paragraphText(newLast)) >
		sharedWordLength(paragraphText(before[0]), paragraphText(after[0]))
	);
}

// A zero count names the preceding line. Extend the boundary by one unchanged line
// when the other side continues the same paragraph or list across the change.
function continuing<T extends BlockRange>(
	blocks: T[],
	boundary: number,
	changed: BlockRange[],
	start: number,
	count: number,
) {
	if (!changed.length) return [];
	const first = changed.some((block) => block.start < start) ? boundary : boundary + 1;
	const last = changed.some((block) => block.end >= start + count) ? boundary + 1 : boundary;
	return blocks.filter((block) => block.start <= last && block.end >= first);
}

export function* changedBlocks<T extends BlockRange>(
	previous: T[],
	current: T[],
	ranges: ChangeRange[],
	paragraphText?: (block: T) => string,
) {
	const seen = new Set<T>();
	for (const { oldStart, oldCount, newStart, newCount } of ranges) {
		const removed = overlap(previous, oldStart, oldCount);
		const added = overlap(current, newStart, newCount);
		const oldBlocks = oldCount
			? removed
			: continuing(previous, oldStart, added, newStart, newCount);
		const newBlocks = newCount ? added : continuing(current, newStart, removed, oldStart, oldCount);
		// A paragraph or list can span several hunks. Compare it only once.
		const before = oldBlocks.filter((block) => !seen.has(block));
		const after = newBlocks.filter((block) => !seen.has(block));
		for (const block of [...before, ...after]) seen.add(block);
		if (!after.length && !before.length) continue;
		const next = current.find((block) => block.start >= newStart + (newCount || 1));
		if (preferTrailingParagraph(before, after, paragraphText)) {
			yield { before: before.slice(0, -1), after: after.slice(0, -1), next: after.at(-1) };
			yield { before: before.slice(-1), after: after.slice(-1), next };
		} else {
			yield { before, after, next };
		}
	}
}
