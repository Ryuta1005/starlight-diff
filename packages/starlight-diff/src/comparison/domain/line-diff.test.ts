import { describe, expect, it } from 'vitest';
import { collectLineChanges } from './line-diff.js';

describe('source line changes', () => {
	it('preserves empty rows, separate changes and a final line without a newline', () => {
		const context = ['Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
		const before = ['Before', '', 'Old line', ...context, 'Old last line'].join('\n');
		const after = ['Before', '', 'New line', '', ...context, 'New last line'].join('\n');
		expect(collectLineChanges(before, after)).toEqual([
			{ oldStart: 3, oldCount: 1, newStart: 3, newCount: 2 },
			{ oldStart: 10, oldCount: 1, newStart: 11, newCount: 1 },
		]);
	});

	it('counts source lines containing literal CR, CRLF and private-use characters', () => {
		const before = 'old\r+text\uE000r\r\ncommon\r\n';
		const after = 'new\r-text\uE000e\r\ncommon\r\n';
		expect(collectLineChanges(before, after)).toEqual([
			{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
		]);
	});

	it('counts a deletion at the next line on the empty side', () => {
		const after = 'One\nTwo\nThree\n';
		expect(collectLineChanges(`${after}Removed\n`, after)).toEqual([
			{ oldStart: 4, oldCount: 1, newStart: 4, newCount: 0 },
		]);
	});

	it('counts one insertion between repeated paragraphs', () => {
		const before = 'Before.\n\nRepeat.\n\nAfter.\n';
		const after = 'Before.\n\nRepeat.\n\nRepeat.\n\nAfter.\n';
		expect(collectLineChanges(before, after)).toEqual([
			{ oldStart: 5, oldCount: 0, newStart: 5, newCount: 2 },
		]);
	});

	it('counts adding the final newline as a change to one line', () => {
		expect(collectLineChanges('One\nTwo', 'One\nTwo\n')).toEqual([
			{ oldStart: 2, oldCount: 1, newStart: 2, newCount: 1 },
		]);
	});

	it('omits unchanged text', () => {
		expect(collectLineChanges('Same\n', 'Same\n')).toEqual([]);
	});
});
