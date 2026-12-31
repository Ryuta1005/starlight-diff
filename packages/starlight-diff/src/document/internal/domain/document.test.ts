import { describe, expect, expectTypeOf, it } from 'vitest';
import type { ChangeRange, ChangeType, Document, SourceChange } from './document';
import { createDocument } from './document';

type ModifiedSourceChange = Extract<SourceChange, { type: 'modified' }>;

describe('Document change type', () => {
	it('restricts source change and range multiplicity in model types', () => {
		expectTypeOf<Document['sourceChanges']>().toEqualTypeOf<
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
			sourceChange: { type: 'added' },
			expected: 'added',
		},
		{
			name: 'modified',
			sourceChange: {
				type: 'modified',
				before: 'before',
				after: 'after',
				ranges: [
					{
						before: { start: 0, end: 1 },
						after: { start: 0, end: 1 },
					},
				],
			},
			expected: 'modified',
		},
		{
			name: 'deleted',
			sourceChange: { type: 'deleted', before: 'before' },
			expected: 'deleted',
		},
	];

	it.each(changeTypeCases)(
		'returns the source change type for a document with one $name source change',
		({ sourceChange, expected }) => {
			const document = createDocument('docs/example.md', [sourceChange]);

			expect(document.getChangeType()).toBe(expected);
		},
	);

	it('returns undefined for a document without source changes', () => {
		expect(createDocument('docs/example.md', []).getChangeType()).toBeUndefined();
	});
});
