import { describe, expect, it } from 'vitest';
import {
	ChangeType,
	Document,
	LineRange,
	type ModifiedDocumentChange,
} from '../../../../domain/document/api';
import { restoreDocument } from './restore-document';

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

function modifiedChange(document: Document): ModifiedDocumentChange {
	const change = document.getDocumentChange();
	if (change?.type !== ChangeType.Modified) throw new Error('Expected modified source change');
	return change;
}

describe('restoreDocument', () => {
	it.each([
		{
			documentChanges: [],
			expectedChangeType: undefined,
			expectedDocumentChangeStatus: undefined,
		},
		{
			documentChanges: [{ type: ChangeType.Added }],
			expectedChangeType: ChangeType.Added,
			expectedDocumentChangeStatus: { path: 'docs/example.md', changeType: ChangeType.Added },
		},
		{
			documentChanges: [{ type: ChangeType.Deleted, before: 'before' }],
			expectedChangeType: ChangeType.Deleted,
			expectedDocumentChangeStatus: { path: 'docs/example.md', changeType: ChangeType.Deleted },
		},
	] as const)(
		'restores a document with change type $expectedChangeType',
		({ documentChanges, expectedChangeType, expectedDocumentChangeStatus }) => {
			const original = new Document('docs/example.md', documentChanges);
			const serialized = JSON.parse(JSON.stringify(original));
			expect(serialized).toEqual({ path: original.path, documentChanges });
			const restored = restoreDocument(serialized);

			expect(restored).toBeInstanceOf(Document);
			expect(restored.path).toBe(original.path);
			expect(restored.getDocumentChange()).toEqual(documentChanges[0]);
			expect(restored.getChangeType()).toBe(expectedChangeType);
			expect(restored.toDocumentChangeStatus()).toEqual(expectedDocumentChangeStatus);
		},
	);

	it('serializes only the document data and restores nested LineRange behavior', () => {
		const document = new Document('docs/example.md', [
			{
				type: ChangeType.Modified,
				before: 'before',
				after: 'after',
				ranges: [
					{
						before: lineRange(0, 1),
						after: lineRange(1, 1),
					},
					{
						before: lineRange(4, 4),
						after: lineRange(4, 6),
					},
				],
			},
		]);
		const serialized = JSON.parse(JSON.stringify(document));
		expect(serialized).toEqual({
			path: 'docs/example.md',
			documentChanges: [
				{
					type: ChangeType.Modified,
					before: 'before',
					after: 'after',
					ranges: [
						{ before: { start: 0, end: 1 }, after: { start: 1, end: 1 } },
						{ before: { start: 4, end: 4 }, after: { start: 4, end: 6 } },
					],
				},
			],
		});
		const restored = restoreDocument(serialized);
		const change = modifiedChange(restored);

		expect(restored).toBeInstanceOf(Document);
		expect(restored.path).toBe('docs/example.md');
		expect(restored.getChangeType()).toBe(ChangeType.Modified);
		expect(restored.toDocumentChangeStatus()).toEqual({
			path: document.path,
			changeType: ChangeType.Modified,
		});
		expect(change).toMatchObject({ type: ChangeType.Modified, before: 'before', after: 'after' });
		expect(change.ranges[0].before).toBeInstanceOf(LineRange);
		expect(change.ranges[0].after).toBeInstanceOf(LineRange);
		expect(change.ranges[0].before.overlaps(lineRange(0, 1))).toBe(true);
		expect(change.ranges[0].after.isEmpty()).toBe(true);
		expect(change.ranges[0].after.contains(lineRange(1, 1))).toBe(true);
		expect(change.ranges[1].before).toBeInstanceOf(LineRange);
		expect(change.ranges[1].after).toBeInstanceOf(LineRange);
		expect(change.ranges[1].before).toMatchObject({ start: 4, end: 4 });
		expect(change.ranges[1].after).toMatchObject({ start: 4, end: 6 });
		expect(change.ranges[1].before.isEmpty()).toBe(true);
		expect(change.ranges[1].after.overlaps(lineRange(5, 6))).toBe(true);
		expect(change.ranges[1].after.contains(lineRange(4, 5))).toBe(true);
	});

	it('rejects invalid serialized range boundaries', () => {
		expect(() =>
			restoreDocument({
				path: 'docs/example.md',
				documentChanges: [
					{
						type: ChangeType.Modified,
						before: 'before',
						after: 'after',
						ranges: [{ before: { start: -1, end: 1 }, after: { start: 0, end: 1 } }],
					},
				],
			}),
		).toThrow(TypeError);
	});
});
