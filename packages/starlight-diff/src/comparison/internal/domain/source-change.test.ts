import { describe, expect, it } from 'vitest';
import { classifySourceChange } from './source-change';

describe('source change classification', () => {
	it('classifies a source with no baseline as added', () => {
		expect(
			classifySourceChange({
				sourcePath: 'new.md',
				before: undefined,
				after: '# New page',
				ranges: [],
			}),
		).toEqual({ kind: 'added', sourcePath: 'new.md' });
	});

	it('classifies a missing current source as deleted', () => {
		expect(
			classifySourceChange({
				sourcePath: 'old.md',
				before: '# Old page',
				after: undefined,
				ranges: [],
			}),
		).toEqual({ kind: 'deleted', sourcePath: 'old.md', before: '# Old page' });
	});

	it('classifies a source with change ranges as modified', () => {
		const ranges = [{ before: { start: 0, end: 1 }, after: { start: 0, end: 2 } }];
		expect(
			classifySourceChange({
				sourcePath: 'edit.md',
				before: '# Before',
				after: '# After\nNew line',
				ranges,
			}),
		).toEqual({
			kind: 'modified',
			sourcePath: 'edit.md',
			before: '# Before',
			after: '# After\nNew line',
			ranges,
		});
	});

	it('does not infer a change when the adapter supplies no ranges', () => {
		expect(
			classifySourceChange({
				sourcePath: 'same.md',
				before: '# Before',
				after: '# After',
				ranges: [],
			}),
		).toBeUndefined();
	});

	it('calculates ranges when the adapter has no Git hunk data', () => {
		expect(
			classifySourceChange({
				sourcePath: 'recreated.md',
				before: 'baseline\n',
				after: 'baseline\nextra\n',
				ranges: undefined,
			}),
		).toEqual({
			kind: 'modified',
			sourcePath: 'recreated.md',
			before: 'baseline\n',
			after: 'baseline\nextra\n',
			ranges: [{ before: { start: 1, end: 1 }, after: { start: 1, end: 2 } }],
		});
	});

	it('keeps an unchanged recreated source out of the comparison', () => {
		expect(
			classifySourceChange({
				sourcePath: 'recreated.md',
				before: 'baseline\n',
				after: 'baseline\n',
				ranges: undefined,
			}),
		).toBeUndefined();
	});

	it('does not classify a source missing from both sides', () => {
		expect(
			classifySourceChange({
				sourcePath: 'missing.md',
				before: undefined,
				after: undefined,
				ranges: [],
			}),
		).toBeUndefined();
	});
});
