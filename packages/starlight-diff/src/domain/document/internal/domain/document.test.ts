import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
	AddedDocumentChange,
	ChangeRange,
	DeletedDocumentChange,
	Document,
	DocumentChange,
	ModifiedDocumentChange,
} from './document';
import { ChangeType, Document as DocumentClass } from './document';
import { LineRange } from './line-range';

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

describe('Document change type', () => {
	it('defines the change types used by the DocumentChange variants', () => {
		expectTypeOf<ChangeType>().toEqualTypeOf<'added' | 'modified' | 'deleted'>();
		expectTypeOf<DocumentChange['type']>().toEqualTypeOf<ChangeType>();
		expectTypeOf<DocumentChange>().toEqualTypeOf<
			AddedDocumentChange | ModifiedDocumentChange | DeletedDocumentChange
		>();
		expectTypeOf<AddedDocumentChange['type']>().toEqualTypeOf<typeof ChangeType.Added>();
		expectTypeOf<ModifiedDocumentChange['type']>().toEqualTypeOf<typeof ChangeType.Modified>();
		expectTypeOf<DeletedDocumentChange['type']>().toEqualTypeOf<typeof ChangeType.Deleted>();
	});

	it('restricts document change and range multiplicity in model types', () => {
		expectTypeOf<'documentChanges' extends keyof Document ? true : false>().toEqualTypeOf<false>();
		expectTypeOf<ConstructorParameters<typeof DocumentClass>[1]>().toEqualTypeOf<
			readonly [] | readonly [DocumentChange]
		>();
		expectTypeOf<ModifiedDocumentChange['ranges']>().toEqualTypeOf<
			readonly [ChangeRange, ...ChangeRange[]]
		>();
	});

	const changeTypeCases: {
		name: string;
		documentChange: DocumentChange;
		expected: ChangeType;
	}[] = [
		{
			name: 'added',
			documentChange: { type: ChangeType.Added },
			expected: 'added',
		},
		{
			name: 'modified',
			documentChange: {
				type: ChangeType.Modified,
				before: 'before',
				after: 'after',
				ranges: [
					{
						before: lineRange(0, 1),
						after: lineRange(0, 1),
					},
				],
			},
			expected: 'modified',
		},
		{
			name: 'deleted',
			documentChange: { type: ChangeType.Deleted, before: 'before' },
			expected: 'deleted',
		},
	];

	it.each(changeTypeCases)(
		'returns the document change type for a document with one $name document change',
		({ documentChange, expected }) => {
			const document = new DocumentClass('docs/example.md', [documentChange]);

			expect(document.getDocumentChange()).toBe(documentChange);
			expect(document.getChangeType()).toBe(expected);
		},
	);

	it('returns undefined for a document without document changes', () => {
		const document = new DocumentClass('docs/example.md', []);

		expect(document.getDocumentChange()).toBeUndefined();
		expect(document.getChangeType()).toBeUndefined();
		expect(document.toDocumentChangeStatus()).toBeUndefined();
	});

	it.each(changeTypeCases)(
		'projects a changed $name document to the document change status read model',
		({ documentChange, expected }) => {
			const document = new DocumentClass('docs/example.md', [documentChange]);

			expect(document.toDocumentChangeStatus()).toEqual({
				path: 'docs/example.md',
				changeType: expected,
			});
		},
	);
});
