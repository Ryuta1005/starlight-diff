import type { ChangeRange } from '../../comparison/domain/change-range';

export interface BlockRange {
	isParagraph?: boolean;
	start: number;
	end: number;
}

function overlap<T extends BlockRange>(blocks: T[], start: number, count: number) {
	return blocks.filter((block) => block.start < start + count && block.end >= start);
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
		// A heading can be added or removed just before an edited paragraph in the same hunk.
		const oldLast = before.at(-1);
		const newLast = after.at(-1);
		if (
			oldLast?.isParagraph &&
			newLast?.isParagraph &&
			before.length !== after.length &&
			before[0].isParagraph !== after[0].isParagraph
		) {
			yield { before: before.slice(0, -1), after: after.slice(0, -1), next: newLast };
			yield { before: [oldLast], after: [newLast], next };
		} else {
			yield { before, after, next };
		}
	}
}
