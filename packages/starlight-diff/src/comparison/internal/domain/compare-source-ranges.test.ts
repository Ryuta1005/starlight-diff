import { describe, expect, it } from 'vitest';
import { compareSourceRanges } from './compare-source-ranges';

describe('source range comparison', () => {
	it('returns the changed line ranges between source versions', () => {
		expect(compareSourceRanges('baseline\n', 'baseline\nextra\n')).toEqual([
			{ before: { start: 1, end: 1 }, after: { start: 1, end: 2 } },
		]);
	});

	it('returns an empty array for unchanged sources', () => {
		expect(compareSourceRanges('baseline\n', 'baseline\n')).toEqual([]);
	});
});
