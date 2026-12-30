import { describe, expect, it } from 'vitest';
import { changedBlocks } from './block-diff';

describe('changedBlocks', () => {
	it('pairs a paragraph only once when separate hunks edit its first and last lines', () => {
		const paragraph = { start: 1, end: 3, isParagraph: true };
		const tail = { start: 5, end: 5, isParagraph: true };
		const changes = changedBlocks(
			[paragraph, tail],
			[{ ...paragraph }, tail],
			[
				{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
				{ oldStart: 3, oldCount: 1, newStart: 3, newCount: 1 },
			],
		);
		expect([...changes]).toEqual([{ before: [paragraph], after: [paragraph], next: tail }]);
	});
	it('targets the inserted paragraph and identifies the next block by line number', () => {
		const next = { start: 5, end: 6, isParagraph: true };
		const inserted = { start: 3, end: 3, isParagraph: true };
		const changes = changedBlocks(
			[{ start: 3, end: 4, isParagraph: true }],
			[inserted, next],
			[{ oldStart: 2, oldCount: 0, newStart: 3, newCount: 2 }],
		);
		expect([...changes]).toEqual([{ before: [], after: [inserted], next }]);
	});
	it('places a removed heading before an edited paragraph in the same hunk', () => {
		const heading = { start: 1, end: 1, isParagraph: false };
		const paragraph = { start: 3, end: 3, isParagraph: true };
		const edited = { start: 1, end: 1, isParagraph: true };
		const changes = changedBlocks(
			[heading, paragraph],
			[edited],
			[{ oldStart: 1, oldCount: 3, newStart: 1, newCount: 1 }],
		);
		expect([...changes]).toEqual([
			{ before: [heading], after: [], next: edited },
			{ before: [paragraph], after: [edited], next: undefined },
		]);
	});
	it('places an entire removed section before the next block', () => {
		const heading = { start: 3, end: 3, isParagraph: false };
		const paragraph = { start: 5, end: 5, isParagraph: true };
		const next = { start: 3, end: 3, isParagraph: true };
		const changes = changedBlocks(
			[heading, paragraph],
			[next],
			[{ oldStart: 3, oldCount: 4, newStart: 2, newCount: 0 }],
		);
		expect([...changes]).toEqual([{ before: [heading, paragraph], after: [], next }]);
	});
	it('keeps both paragraphs unmarked when only a separator was inserted', () => {
		const changes = changedBlocks(
			[{ start: 1, end: 2, isParagraph: true }],
			[
				{ start: 1, end: 1, isParagraph: true },
				{ start: 3, end: 3, isParagraph: true },
			],
			[{ oldStart: 1, oldCount: 0, newStart: 2, newCount: 1 }],
		);
		expect([...changes]).toEqual([]);
	});
	it.each([
		{
			name: 'first line',
			before: { start: 1, end: 3, isParagraph: true },
			after: { start: 1, end: 2, isParagraph: true },
			range: { oldStart: 1, oldCount: 1, newStart: 0, newCount: 0 },
		},
		{
			name: 'middle line',
			before: { start: 1, end: 3, isParagraph: true },
			after: { start: 1, end: 2, isParagraph: true },
			range: { oldStart: 2, oldCount: 1, newStart: 1, newCount: 0 },
		},
		{
			name: 'last line',
			before: { start: 1, end: 3, isParagraph: true },
			after: { start: 1, end: 2, isParagraph: true },
			range: { oldStart: 3, oldCount: 1, newStart: 2, newCount: 0 },
		},
	])('keeps the block paired on deletion of its $name', ({ before, after, range }) => {
		const [change] = changedBlocks([before], [after], [range]);
		expect(change.before).toEqual([before]);
		expect(change.after).toEqual([after]);
	});
});
