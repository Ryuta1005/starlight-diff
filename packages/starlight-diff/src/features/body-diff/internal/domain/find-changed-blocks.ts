import { type ChangeRange, LineRange } from '../../../../domain/document/api';

function overlapping<T extends { range: LineRange }>(blocks: T[], range: LineRange) {
	return blocks.filter((block) => block.range.overlaps(range));
}

// Empty ranges are boundaries, so they never overlap. A block on the other
// side can show whether content continues across that boundary.
function continuing<T extends { range: LineRange }>(
	blocks: T[],
	boundary: number,
	changed: T[],
	changedRange: LineRange,
) {
	const continuesBefore = changed.some((block) => block.range.start < changedRange.start);
	const continuesAfter = changed.some((block) => block.range.end > changedRange.end);
	const adjacent = LineRange.create(
		continuesBefore ? boundary - 1 : boundary,
		continuesAfter ? boundary + 1 : boundary,
	);
	return adjacent ? overlapping(blocks, adjacent) : [];
}

export function completeAdditions<T extends { range: LineRange }>(
	blocks: T[],
	ranges: readonly ChangeRange[],
): T[] {
	const added: T[] = [];
	for (const { before, after } of ranges) {
		if (!before.isEmpty()) return [];
		const changed = overlapping(blocks, after);
		if (changed.some((block) => !after.contains(block.range))) return [];
		added.push(...changed);
	}
	return added;
}

export function changedBlocks<T extends { range: LineRange }>(
	previous: T[],
	current: T[],
	ranges: readonly ChangeRange[],
) {
	const groups: { before: T[]; after: T[]; next: T | undefined; ranges: ChangeRange[] }[] = [];
	for (const range of ranges) {
		const { before: oldLines, after: newLines } = range;
		const before = overlapping(previous, oldLines);
		const after = overlapping(current, newLines);
		if (oldLines.isEmpty()) before.push(...continuing(previous, oldLines.start, after, newLines));
		if (newLines.isEmpty()) after.push(...continuing(current, newLines.start, before, oldLines));
		if (!before.length && !after.length) continue;

		const next = current.find((block) => block.range.start >= newLines.end);
		const first = groups.findIndex(
			(group) =>
				before.some((block) => group.before.includes(block)) ||
				after.some((block) => group.after.includes(block)),
		);
		groups.push({ before, after, next, ranges: [range] });
		if (first === -1) continue;

		// Hunk ranges are in document order. Include intervening edits when the
		// current hunk touches a block already in an earlier display group.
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
