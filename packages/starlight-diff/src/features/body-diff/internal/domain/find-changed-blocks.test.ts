import { describe, expect, it } from 'vitest';
import { LineRange } from '../../../../domain/document/api';
import { changedBlocks } from './find-changed-blocks';

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

describe('changedBlocks', () => {
	it('pairs a paragraph only once when separate hunks edit its first and last lines', () => {
		const paragraph = { range: lineRange(0, 3) };
		const tail = { range: lineRange(4, 5) };
		const changes = changedBlocks(
			[paragraph, tail],
			[{ ...paragraph }, tail],
			[
				{ before: lineRange(0, 1), after: lineRange(0, 1) },
				{ before: lineRange(2, 3), after: lineRange(2, 3) },
			],
		);
		expect(changes).toMatchObject([{ before: [paragraph], after: [paragraph], next: tail }]);
	});
	it('uses every hunk before deciding if a paragraph can be paired', () => {
		const before = { range: lineRange(0, 3) };
		const after = { range: lineRange(0, 3) };
		const extra = { range: lineRange(4, 5) };
		const ranges = [
			{ before: lineRange(0, 1), after: lineRange(0, 1) },
			{ before: lineRange(2, 3), after: lineRange(2, 5) },
		];
		expect(changedBlocks([before], [after, extra], ranges)).toEqual([
			{ before: [before], after: [after, extra], ranges, next: undefined },
		]);
	});
	const paragraph = [{ range: lineRange(0, 4) }];
	const split = [
		{ range: lineRange(0, 2) },
		{ range: lineRange(3, 4) },
		{ range: lineRange(5, 7) },
	];
	it.each([
		{
			name: 'an intervening heading inserted',
			before: paragraph,
			after: split,
			ranges: [
				{ before: lineRange(0, 1), after: lineRange(0, 1) },
				{ before: lineRange(2, 2), after: lineRange(2, 5) },
				{ before: lineRange(3, 4), after: lineRange(6, 7) },
			],
		},
		{
			name: 'an intervening heading removed',
			before: split,
			after: paragraph,
			ranges: [
				{ before: lineRange(0, 1), after: lineRange(0, 1) },
				{ before: lineRange(2, 5), after: lineRange(2, 2) },
				{ before: lineRange(6, 7), after: lineRange(3, 4) },
			],
		},
	])('groups edits at both ends of a paragraph with $name', ({ before, after, ranges }) => {
		expect(changedBlocks(before, after, ranges)).toEqual([
			{ before, after, ranges, next: undefined },
		]);
	});
	it('targets the inserted paragraph and identifies the next block by line number', () => {
		const next = { range: lineRange(4, 6) };
		const inserted = { range: lineRange(2, 3) };
		const changes = changedBlocks(
			[{ range: lineRange(2, 4) }],
			[inserted, next],
			[{ before: lineRange(2, 2), after: lineRange(2, 4) }],
		);
		expect(changes).toMatchObject([{ before: [], after: [inserted], next }]);
	});
	it('groups a removed heading with the edited paragraph in the same hunk', () => {
		const heading = { range: lineRange(0, 1) };
		const paragraph = { range: lineRange(2, 3) };
		const edited = { range: lineRange(0, 1) };
		const changes = changedBlocks(
			[heading, paragraph],
			[edited],
			[{ before: lineRange(0, 3), after: lineRange(0, 1) }],
		);
		expect(changes).toMatchObject([
			{ before: [heading, paragraph], after: [edited], next: undefined },
		]);
	});
	it('places an entire removed section before the next block', () => {
		const heading = { range: lineRange(2, 3) };
		const paragraph = { range: lineRange(4, 5) };
		const next = { range: lineRange(2, 3) };
		const changes = changedBlocks(
			[heading, paragraph],
			[next],
			[{ before: lineRange(2, 6), after: lineRange(2, 2) }],
		);
		expect(changes).toMatchObject([{ before: [heading, paragraph], after: [], next }]);
	});
	it('keeps both paragraphs unmarked when only a separator was inserted', () => {
		const changes = changedBlocks(
			[{ range: lineRange(0, 2) }],
			[{ range: lineRange(0, 1) }, { range: lineRange(2, 3) }],
			[{ before: lineRange(1, 1), after: lineRange(1, 2) }],
		);
		expect(changes).toMatchObject([]);
	});
	it.each([
		{
			name: 'first line',
			before: { range: lineRange(0, 3) },
			after: { range: lineRange(0, 2) },
			range: { before: lineRange(0, 1), after: lineRange(0, 0) },
		},
		{
			name: 'middle line',
			before: { range: lineRange(0, 3) },
			after: { range: lineRange(0, 2) },
			range: { before: lineRange(1, 2), after: lineRange(1, 1) },
		},
		{
			name: 'last line',
			before: { range: lineRange(0, 3) },
			after: { range: lineRange(0, 2) },
			range: { before: lineRange(2, 3), after: lineRange(2, 2) },
		},
	])('keeps the block paired on deletion of its $name', ({ before, after, range }) => {
		const [change] = changedBlocks([before], [after], [range]);
		expect(change.before).toEqual([before]);
		expect(change.after).toEqual([after]);
	});
});
