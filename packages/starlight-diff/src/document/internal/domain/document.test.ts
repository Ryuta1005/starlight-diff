import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
	AddedSourceChange,
	ChangeRange,
	DeletedSourceChange,
	Document,
	ModifiedSourceChange,
	SourceChange,
} from './document';
import { ChangeType, Document as DocumentClass } from './document';
import { LineRange } from './line-range';

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

describe('Document change type', () => {
	it('defines the change types used by the SourceChange variants', () => {
		expectTypeOf<ChangeType>().toEqualTypeOf<'added' | 'modified' | 'deleted'>();
		expectTypeOf<SourceChange['type']>().toEqualTypeOf<ChangeType>();
		expectTypeOf<SourceChange>().toEqualTypeOf<
			AddedSourceChange | ModifiedSourceChange | DeletedSourceChange
		>();
		expectTypeOf<AddedSourceChange['type']>().toEqualTypeOf<typeof ChangeType.Added>();
		expectTypeOf<ModifiedSourceChange['type']>().toEqualTypeOf<typeof ChangeType.Modified>();
		expectTypeOf<DeletedSourceChange['type']>().toEqualTypeOf<typeof ChangeType.Deleted>();
	});

	it('restricts source change and range multiplicity in model types', () => {
		expectTypeOf<'sourceChanges' extends keyof Document ? true : false>().toEqualTypeOf<false>();
		expectTypeOf<ConstructorParameters<typeof DocumentClass>[1]>().toEqualTypeOf<
			readonly [] | readonly [SourceChange]
		>();
		expectTypeOf<ModifiedSourceChange['ranges']>().toEqualTypeOf<
			readonly [ChangeRange, ...ChangeRange[]]
		>();
	});

	const changeTypeCases: {
		name: string;
		sourceChange: SourceChange;
		expected: ChangeType;
	}[] = [
		{
			name: 'added',
			sourceChange: { type: ChangeType.Added },
			expected: 'added',
		},
		{
			name: 'modified',
			sourceChange: {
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
			sourceChange: { type: ChangeType.Deleted, before: 'before' },
			expected: 'deleted',
		},
	];

	it.each(changeTypeCases)(
		'returns the source change type for a document with one $name source change',
		({ sourceChange, expected }) => {
			const document = new DocumentClass('docs/example.md', [sourceChange]);

			expect(document.getChangeType()).toBe(expected);
		},
	);

	it('returns undefined for a document without source changes', () => {
		const document = new DocumentClass('docs/example.md', []);

		expect(document.getSourceChange()).toBeUndefined();
		expect(document.getChangeType()).toBeUndefined();
		expect(document.toDocumentChange()).toBeUndefined();
	});

	it.each(changeTypeCases)(
		'projects a changed $name document to the sidebar read model',
		({ sourceChange, expected }) => {
			const document = new DocumentClass('docs/example.md', [sourceChange]);

			expect(document.toDocumentChange()).toEqual({
				path: 'docs/example.md',
				changeType: expected,
			});
		},
	);
});
