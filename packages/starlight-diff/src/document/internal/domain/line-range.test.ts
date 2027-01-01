import { describe, expect, expectTypeOf, it } from 'vitest';
import { LineRange } from './line-range';

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

describe('LineRange', () => {
	it.each([
		[0, 0, { start: 0, end: 0 }],
		[0, 1, { start: 0, end: 1 }],
		[
			Number.MAX_SAFE_INTEGER,
			Number.MAX_SAFE_INTEGER,
			{
				start: Number.MAX_SAFE_INTEGER,
				end: Number.MAX_SAFE_INTEGER,
			},
		],
	] as const)('creates a valid half-open range [%i, %i)', (start, end, expected) => {
		expect(LineRange.create(start, end)).toEqual(expected);
	});

	it.each([
		[-1, 0],
		[1, 0],
		[0, Number.MAX_SAFE_INTEGER + 1],
		[0.5, 1],
	] as const)('rejects invalid half-open bounds %j', (start, end) => {
		expect(LineRange.create(start, end)).toBeUndefined();
	});

	it('keeps generated boundaries immutable', () => {
		expectTypeOf<Pick<LineRange, 'start' | 'end'>>().toEqualTypeOf<
			Readonly<{ start: number; end: number }>
		>();
	});

	it('treats an empty range as an empty boundary that overlaps nothing', () => {
		const empty = lineRange(2, 2);
		const occupied = lineRange(1, 4);

		expect(empty.isEmpty()).toBe(true);
		expect(occupied.isEmpty()).toBe(false);
		expect(empty.overlaps(occupied)).toBe(false);
		expect(occupied.overlaps(empty)).toBe(false);
	});

	it('does not treat adjacent ranges as overlapping', () => {
		expect(lineRange(0, 2).overlaps(lineRange(2, 4))).toBe(false);
		expect(lineRange(2, 4).overlaps(lineRange(0, 2))).toBe(false);
	});

	it('detects partial and identical overlap', () => {
		const range = lineRange(1, 4);

		expect(range.overlaps(lineRange(3, 5))).toBe(true);
		expect(range.overlaps(range)).toBe(true);
	});

	it('checks containment including an empty boundary at the end', () => {
		const range = lineRange(1, 4);

		expect(range.contains(lineRange(2, 3))).toBe(true);
		expect(range.contains(lineRange(4, 4))).toBe(true);
		expect(range.contains(lineRange(0, 2))).toBe(false);
		expect(range.contains(lineRange(3, 5))).toBe(false);
	});

	it.each([
		[1, 1, { start: 0, end: 1 }],
		[4, 6, { start: 3, end: 6 }],
		[7, 6, undefined],
		[0, 1, undefined],
		[1.5, 2, undefined],
		[1, 1.5, undefined],
		[Number.NaN, 1, undefined],
		[1, Number.NaN, undefined],
		[Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER + 1, undefined],
		[1, Number.MAX_SAFE_INTEGER + 1, undefined],
	] as const)(
		'converts one-based closed lines %i-%i to a half-open range',
		(start, end, expected) => {
			expect(LineRange.fromClosed(start, end)).toEqual(expected);
		},
	);
});
