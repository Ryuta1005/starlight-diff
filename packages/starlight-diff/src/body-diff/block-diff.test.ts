import { describe, expect, it } from 'vitest';
import { changedBlocks } from './block-diff';

describe('changedBlocks', () => {
	it('pairs a paragraph only once when separate hunks edit its first and last lines', () => {
		const paragraph = { start: 1, end: 3 };
		const tail = { start: 5, end: 5 };
		const changes = changedBlocks(
			[paragraph, tail],
			[{ ...paragraph }, tail],
			[
				{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
				{ oldStart: 3, oldCount: 1, newStart: 3, newCount: 1 },
			],
		);
		expect(changes).toMatchObject([{ before: [paragraph], after: [paragraph], next: tail }]);
	});
	it('uses every hunk before deciding if a paragraph can be paired', () => {
		const before = { start: 1, end: 3 };
		const after = { start: 1, end: 3 };
		const extra = { start: 5, end: 5 };
		const ranges = [
			{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
			{ oldStart: 3, oldCount: 1, newStart: 3, newCount: 3 },
		];
		expect(changedBlocks([before], [after, extra], ranges)).toEqual([
			{ before: [before], after: [after, extra], ranges, next: undefined },
		]);
	});
	const paragraph = [{ start: 1, end: 4 }];
	const split = [
		{ start: 1, end: 2 },
		{ start: 4, end: 4 },
		{ start: 6, end: 7 },
	];
	it.each([
		{
			name: 'an intervening heading inserted',
			before: paragraph,
			after: split,
			ranges: [
				{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
				{ oldStart: 2, oldCount: 0, newStart: 3, newCount: 3 },
				{ oldStart: 4, oldCount: 1, newStart: 7, newCount: 1 },
			],
		},
		{
			name: 'an intervening heading removed',
			before: split,
			after: paragraph,
			ranges: [
				{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
				{ oldStart: 3, oldCount: 3, newStart: 2, newCount: 0 },
				{ oldStart: 7, oldCount: 1, newStart: 4, newCount: 1 },
			],
		},
	])('groups edits at both ends of a paragraph with $name', ({ before, after, ranges }) => {
		expect(changedBlocks(before, after, ranges)).toEqual([
			{ before, after, ranges, next: undefined },
		]);
	});
	it('targets the inserted paragraph and identifies the next block by line number', () => {
		const next = { start: 5, end: 6 };
		const inserted = { start: 3, end: 3 };
		const changes = changedBlocks(
			[{ start: 3, end: 4 }],
			[inserted, next],
			[{ oldStart: 2, oldCount: 0, newStart: 3, newCount: 2 }],
		);
		expect(changes).toMatchObject([{ before: [], after: [inserted], next }]);
	});
	it('groups a removed heading with the edited paragraph in the same hunk', () => {
		const heading = { start: 1, end: 1 };
		const paragraph = { start: 3, end: 3 };
		const edited = { start: 1, end: 1 };
		const changes = changedBlocks(
			[heading, paragraph],
			[edited],
			[{ oldStart: 1, oldCount: 3, newStart: 1, newCount: 1 }],
		);
		expect(changes).toMatchObject([
			{ before: [heading, paragraph], after: [edited], next: undefined },
		]);
	});
	it('places an entire removed section before the next block', () => {
		const heading = { start: 3, end: 3 };
		const paragraph = { start: 5, end: 5 };
		const next = { start: 3, end: 3 };
		const changes = changedBlocks(
			[heading, paragraph],
			[next],
			[{ oldStart: 3, oldCount: 4, newStart: 2, newCount: 0 }],
		);
		expect(changes).toMatchObject([{ before: [heading, paragraph], after: [], next }]);
	});
	it('keeps both paragraphs unmarked when only a separator was inserted', () => {
		const changes = changedBlocks(
			[{ start: 1, end: 2 }],
			[
				{ start: 1, end: 1 },
				{ start: 3, end: 3 },
			],
			[{ oldStart: 1, oldCount: 0, newStart: 2, newCount: 1 }],
		);
		expect(changes).toMatchObject([]);
	});
	it.each([
		{
			name: 'first line',
			before: { start: 1, end: 3 },
			after: { start: 1, end: 2 },
			range: { oldStart: 1, oldCount: 1, newStart: 0, newCount: 0 },
		},
		{
			name: 'middle line',
			before: { start: 1, end: 3 },
			after: { start: 1, end: 2 },
			range: { oldStart: 2, oldCount: 1, newStart: 1, newCount: 0 },
		},
		{
			name: 'last line',
			before: { start: 1, end: 3 },
			after: { start: 1, end: 2 },
			range: { oldStart: 3, oldCount: 1, newStart: 2, newCount: 0 },
		},
	])('keeps the block paired on deletion of its $name', ({ before, after, range }) => {
		const [change] = changedBlocks([before], [after], [range]);
		expect(change.before).toEqual([before]);
		expect(change.after).toEqual([after]);
	});
});
