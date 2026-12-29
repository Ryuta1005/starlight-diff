import { describe, expect, it, vi } from 'vitest';
import {
	getToggleState,
	readToggleState,
	storageKeyForBase,
	writeToggleState,
} from './toggle-state.js';

function storage(value: string | null = null): Storage {
	return {
		getItem: vi.fn(() => value),
		setItem: vi.fn(),
	} as unknown as Storage;
}

describe('toggle state', () => {
	describe('saved preference', () => {
		it('uses the configured value when no storage object is available', () => {
			expect(readToggleState(undefined, 'preference', false)).toBe(false);
			expect(readToggleState(undefined, 'preference', true)).toBe(true);
			expect(writeToggleState(undefined, 'preference', false)).toBe(false);
		});

		it('stores the disabled selection as off', () => {
			const target = storage();

			expect(writeToggleState(target, 'preference', false)).toBe(true);
			expect(target.setItem).toHaveBeenCalledExactlyOnceWith('preference', 'off');
		});

		it.each([
			['on', true],
			['off', false],
			['invalid', true],
			[null, true],
		] as const)('uses %s with the configured initial value', (value, expected) => {
			expect(getToggleState(value, true)).toBe(expected);
		});

		it('uses the configured initial value when a saved preference is invalid', () => {
			expect(getToggleState('unknown', false)).toBe(false);
		});

		it('uses the configured initial value when reading storage throws', () => {
			const source = storage();
			vi.mocked(source.getItem).mockImplementation(() => {
				throw new DOMException('Storage blocked');
			});

			expect(readToggleState(source, 'preference', false)).toBe(false);
		});

		it('writes the current selection without throwing when storage is unavailable', () => {
			const target = storage();
			vi.mocked(target.setItem).mockImplementation(() => {
				throw new DOMException('Storage blocked');
			});

			expect(writeToggleState(target, 'preference', true)).toBe(false);
			expect(target.setItem).toHaveBeenCalledExactlyOnceWith('preference', 'on');
		});
	});

	describe('site storage key', () => {
		it('normalizes Astro base paths before creating the preference key', () => {
			expect(storageKeyForBase('/')).toBe('starlight-diff:/:body-visible');
			expect(storageKeyForBase('/docs')).toBe('starlight-diff:/docs/:body-visible');
			expect(storageKeyForBase('docs/')).toBe('starlight-diff:/docs/:body-visible');
		});

		it('separates saved selections for different Astro base paths', () => {
			expect(storageKeyForBase('/manual/')).not.toBe(storageKeyForBase('/reference/'));
		});
	});
});
