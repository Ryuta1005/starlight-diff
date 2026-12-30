import type { ChangeRange } from '../comparison/prepare-diffs';

export interface BlockRange {
	start: number;
	end: number;
}

function overlap<T extends BlockRange>(blocks: T[], start: number, count: number) {
	return blocks.filter((block) => block.start < start + count && block.end >= start);
}

// A partial overlap means an existing block continues across the edit.
// The same rule applies to top-level blocks and to direct list items.
export function completeAdditions<T extends BlockRange>(
	blocks: T[],
	ranges: ChangeRange[],
): T[] | undefined {
	const added: T[] = [];
	for (const { oldCount, newStart, newCount } of ranges) {
		if (oldCount) return;
		for (const block of overlap(blocks, newStart, newCount)) {
			if (block.start < newStart || block.end >= newStart + newCount) return;
			added.push(block);
		}
	}
	return added;
}

// A zero count names the preceding line. A block that extends outside the
// edited range continues on the unchanged line just before or after it.
function continuing<T extends BlockRange>(
	blocks: T[],
	boundary: number,
	changed: T[],
	start: number,
	count: number,
) {
	const first = changed.some((block) => block.start < start) ? boundary : boundary + 1;
	const last = changed.some((block) => block.end >= start + count) ? boundary + 1 : boundary;
	return first > last ? [] : overlap(blocks, first, last - first + 1);
}

export function changedBlocks<T extends BlockRange>(
	previous: T[],
	current: T[],
	ranges: ChangeRange[],
) {
	const groups: { before: T[]; after: T[]; next: T | undefined; ranges: ChangeRange[] }[] = [];
	for (const range of ranges) {
		const { oldStart, oldCount, newStart, newCount } = range;
		const before = oldCount ? overlap(previous, oldStart, oldCount) : [];
		const after = newCount ? overlap(current, newStart, newCount) : [];
		if (!oldCount) before.push(...continuing(previous, oldStart, after, newStart, newCount));
		if (!newCount) after.push(...continuing(current, newStart, before, oldStart, oldCount));
		if (!before.length && !after.length) continue;

		const next = current.find((block) => block.start >= newStart + (newCount || 1));
		// A standalone insertion or deletion can separate edits to the same block.
		const first = groups.findIndex(
			(group) =>
				before.some((b) => group.before.includes(b)) || after.some((b) => group.after.includes(b)),
		);
		groups.push({ before, after, next, ranges: [range] });
		if (first === -1) continue;

		const shared = groups.splice(first);
		groups.push({
			before: [...new Set(shared.flatMap((group) => group.before))],
			after: [...new Set(shared.flatMap((group) => group.after))],
			ranges: shared.flatMap((group) => group.ranges),
			next,
		});
	}
	return groups;
}
