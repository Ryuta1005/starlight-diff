import { describe, expect, it } from 'vitest';
import { changedBlocks } from './find-changed-blocks';

describe('changedBlocks', () => {
	it('pairs a paragraph only once when separate hunks edit its first and last lines', () => {
		const paragraph = { range: { start: 0, end: 3 } };
		const tail = { range: { start: 4, end: 5 } };
		const changes = changedBlocks(
			[paragraph, tail],
			[{ ...paragraph }, tail],
			[
				{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } },
				{ before: { start: 2, end: 3 }, after: { start: 2, end: 3 } },
			],
		);
		expect(changes).toMatchObject([{ before: [paragraph], after: [paragraph], next: tail }]);
	});
	it('uses every hunk before deciding if a paragraph can be paired', () => {
		const before = { range: { start: 0, end: 3 } };
		const after = { range: { start: 0, end: 3 } };
		const extra = { range: { start: 4, end: 5 } };
		const ranges = [
			{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } },
			{ before: { start: 2, end: 3 }, after: { start: 2, end: 5 } },
		];
		expect(changedBlocks([before], [after, extra], ranges)).toEqual([
			{ before: [before], after: [after, extra], ranges, next: undefined },
		]);
	});
	const paragraph = [{ range: { start: 0, end: 4 } }];
	const split = [
		{ range: { start: 0, end: 2 } },
		{ range: { start: 3, end: 4 } },
		{ range: { start: 5, end: 7 } },
	];
	it.each([
		{
			name: 'an intervening heading inserted',
			before: paragraph,
			after: split,
			ranges: [
				{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } },
				{ before: { start: 2, end: 2 }, after: { start: 2, end: 5 } },
				{ before: { start: 3, end: 4 }, after: { start: 6, end: 7 } },
			],
		},
		{
			name: 'an intervening heading removed',
			before: split,
			after: paragraph,
			ranges: [
				{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } },
				{ before: { start: 2, end: 5 }, after: { start: 2, end: 2 } },
				{ before: { start: 6, end: 7 }, after: { start: 3, end: 4 } },
			],
		},
	])('groups edits at both ends of a paragraph with $name', ({ before, after, ranges }) => {
		expect(changedBlocks(before, after, ranges)).toEqual([
			{ before, after, ranges, next: undefined },
		]);
	});
	it('targets the inserted paragraph and identifies the next block by line number', () => {
		const next = { range: { start: 4, end: 6 } };
		const inserted = { range: { start: 2, end: 3 } };
		const changes = changedBlocks(
			[{ range: { start: 2, end: 4 } }],
			[inserted, next],
			[{ before: { start: 2, end: 2 }, after: { start: 2, end: 4 } }],
		);
		expect(changes).toMatchObject([{ before: [], after: [inserted], next }]);
	});
	it('groups a removed heading with the edited paragraph in the same hunk', () => {
		const heading = { range: { start: 0, end: 1 } };
		const paragraph = { range: { start: 2, end: 3 } };
		const edited = { range: { start: 0, end: 1 } };
		const changes = changedBlocks(
			[heading, paragraph],
			[edited],
			[{ before: { start: 0, end: 3 }, after: { start: 0, end: 1 } }],
		);
		expect(changes).toMatchObject([
			{ before: [heading, paragraph], after: [edited], next: undefined },
		]);
	});
	it('places an entire removed section before the next block', () => {
		const heading = { range: { start: 2, end: 3 } };
		const paragraph = { range: { start: 4, end: 5 } };
		const next = { range: { start: 2, end: 3 } };
		const changes = changedBlocks(
			[heading, paragraph],
			[next],
			[{ before: { start: 2, end: 6 }, after: { start: 2, end: 2 } }],
		);
		expect(changes).toMatchObject([{ before: [heading, paragraph], after: [], next }]);
	});
	it('keeps both paragraphs unmarked when only a separator was inserted', () => {
		const changes = changedBlocks(
			[{ range: { start: 0, end: 2 } }],
			[{ range: { start: 0, end: 1 } }, { range: { start: 2, end: 3 } }],
			[{ before: { start: 1, end: 1 }, after: { start: 1, end: 2 } }],
		);
		expect(changes).toMatchObject([]);
	});
	it.each([
		{
			name: 'first line',
			before: { range: { start: 0, end: 3 } },
			after: { range: { start: 0, end: 2 } },
			range: { before: { start: 0, end: 1 }, after: { start: 0, end: 0 } },
		},
		{
			name: 'middle line',
			before: { range: { start: 0, end: 3 } },
			after: { range: { start: 0, end: 2 } },
			range: { before: { start: 1, end: 2 }, after: { start: 1, end: 1 } },
		},
		{
			name: 'last line',
			before: { range: { start: 0, end: 3 } },
			after: { range: { start: 0, end: 2 } },
			range: { before: { start: 2, end: 3 }, after: { start: 2, end: 2 } },
		},
	])('keeps the block paired on deletion of its $name', ({ before, after, range }) => {
		const [change] = changedBlocks([before], [after], [range]);
		expect(change.before).toEqual([before]);
		expect(change.after).toEqual([after]);
	});
});
