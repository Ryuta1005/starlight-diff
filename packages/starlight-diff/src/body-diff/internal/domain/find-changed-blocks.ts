import type { ChangeRange, LineRange } from '../../../document/api';

function isEmpty(range: LineRange) {
	return range.start === range.end;
}

function overlaps(a: LineRange, b: LineRange) {
	return !isEmpty(a) && !isEmpty(b) && a.start < b.end && b.start < a.end;
}

function overlapping<T extends { range: LineRange }>(blocks: T[], range: LineRange) {
	return blocks.filter((block) => overlaps(block.range, range));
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
	const adjacent = {
		start: continuesBefore ? boundary - 1 : boundary,
		end: continuesAfter ? boundary + 1 : boundary,
	};
	return overlapping(blocks, adjacent);
}

export function completeAdditions<T extends { range: LineRange }>(
	blocks: T[],
	ranges: readonly ChangeRange[],
): T[] {
	const added: T[] = [];
	for (const { before, after } of ranges) {
		if (!isEmpty(before)) return [];
		const changed = overlapping(blocks, after);
		if (changed.some((block) => block.range.start < after.start || block.range.end > after.end))
			return [];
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
		if (isEmpty(oldLines)) before.push(...continuing(previous, oldLines.start, after, newLines));
		if (isEmpty(newLines)) after.push(...continuing(current, newLines.start, before, oldLines));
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
