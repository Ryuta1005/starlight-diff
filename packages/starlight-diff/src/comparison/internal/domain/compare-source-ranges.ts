import { structuredPatch } from 'diff';
import type { ChangeRange } from '../../../document/api';

export function compareSourceRanges(before: string, after: string): ChangeRange[] {
	return structuredPatch('document', 'document', before, after, undefined, undefined, {
		context: 0,
	}).hunks.map(({ oldStart, oldLines, newStart, newLines }) => {
		const toLineRange = (start: number, count: number) => {
			const first = start - 1;
			return { start: first, end: first + count };
		};
		return {
			before: toLineRange(oldStart, oldLines),
			after: toLineRange(newStart, newLines),
		};
	});
}
