import { structuredPatch } from 'diff';
import { type ChangeRange, LineRange } from '../../../../domain/document/api';

export function compareSourceRanges(before: string, after: string): ChangeRange[] {
	return structuredPatch('document', 'document', before, after, undefined, undefined, {
		context: 0,
	}).hunks.map(({ oldStart, oldLines, newStart, newLines }) => {
		const toLineRange = (start: number, count: number) => {
			const first = start === 0 && count === 0 ? 0 : start - 1;
			const range = LineRange.create(first, first + count);
			if (!range) throw new Error('Invalid source change range');
			return range;
		};
		return {
			before: toLineRange(oldStart, oldLines),
			after: toLineRange(newStart, newLines),
		};
	});
}
