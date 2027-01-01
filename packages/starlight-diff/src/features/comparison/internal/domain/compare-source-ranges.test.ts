import { describe, expect, it } from 'vitest';
import type { ChangeRange } from '../../../../domain/document/api';
import { compareSourceRanges } from './compare-source-ranges';

function rangeData(ranges: ChangeRange[]) {
	return ranges.map(({ before, after }) => ({
		before: { start: before.start, end: before.end },
		after: { start: after.start, end: after.end },
	}));
}

describe('source range comparison', () => {
	it('returns the changed line ranges between source versions', () => {
		expect(rangeData(compareSourceRanges('baseline\n', 'baseline\nextra\n'))).toEqual([
			{ before: { start: 1, end: 1 }, after: { start: 1, end: 2 } },
		]);
	});

	it('returns an empty array for unchanged sources', () => {
		expect(compareSourceRanges('baseline\n', 'baseline\n')).toEqual([]);
	});

	it('maps deleted lines to an empty after range at the deletion boundary', () => {
		expect(rangeData(compareSourceRanges('first\nremoved\nlast\n', 'first\nlast\n'))).toEqual([
			{ before: { start: 1, end: 2 }, after: { start: 1, end: 1 } },
		]);
	});

	it('maps an insertion before the first line to the zero boundary', () => {
		expect(rangeData(compareSourceRanges('first\n', 'added\nfirst\n'))).toEqual([
			{ before: { start: 0, end: 0 }, after: { start: 0, end: 1 } },
		]);
	});

	it('maps an insertion into an empty source to the zero boundary', () => {
		expect(rangeData(compareSourceRanges('', 'added\n'))).toEqual([
			{ before: { start: 0, end: 0 }, after: { start: 0, end: 1 } },
		]);
	});
});
