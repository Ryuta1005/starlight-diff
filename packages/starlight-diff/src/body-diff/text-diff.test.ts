import { expect, it } from 'vitest';
import { compareItems, compareText } from './text-diff';

it('preserves the original quotation marks in removed text', () => {
	const parts = compareText('“old” guide', 'guide');
	expect(
		parts
			.filter((part) => part.removed)
			.map((part) => part.value)
			.join(''),
	).toBe('“old” ');
	expect(parts.filter((part) => part.added)).toEqual([]);
});
it('limits a Japanese edit to the changed words', () => {
	const parts = compareText('設定は必須です。', '設定は任意です。');
	expect(parts.filter((part) => part.removed).map((part) => part.value)).toEqual(['必須']);
	expect(parts.filter((part) => part.added).map((part) => part.value)).toEqual(['任意']);
});
it('ignores rendered typography and line breaks when matching list items', () => {
	const parts = compareItems(['Read\n"more"...', 'OLD'], ['Read “more”…', 'NEW']);
	expect(parts).toMatchObject([
		{ count: 1, added: false, removed: false },
		{ removed: true, value: ['OLD'] },
		{ added: true, value: ['NEW'] },
	]);
});
