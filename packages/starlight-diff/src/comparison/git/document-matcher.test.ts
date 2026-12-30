import { describe, expect, it } from 'vitest';
import { createDocsMatcher } from './document-matcher';

describe('default docsLoader selection', () => {
	const matches = createDocsMatcher();
	it.each(['md', 'mdx', 'markdown', 'mdown', 'mkdn', 'mkd', 'mdwn'])(
		'includes .%s documents',
		(extension) => {
			expect(matches(`guide.${extension}`)).toBe(true);
		},
	);
	it.each(['.draft.md', 'nested/.draft.md'])('includes dotfiles such as %s', (path) => {
		expect(matches(path)).toBe(true);
	});
	it.each([
		'.draft.MD',
		'page.mdoc',
		'.hidden/page.md',
		'nested/.hidden/page.md',
		'_private.md',
		'nested/_private.mdx',
	])('excludes %s', (path) => {
		expect(matches(path)).toBe(false);
	});
});

describe('custom document patterns', () => {
	it('respects extension case and standard glob dotfile rules', () => {
		const matches = createDocsMatcher(['**/*.md']);
		expect(
			[
				'nested/page.md',
				'nested/page.mdx',
				'nested/page.MD',
				'.hidden/page.md',
				'notes/.hidden.md',
			].filter((path) => matches(path)),
		).toEqual(['nested/page.md']);
	});
	it.each([
		{ patterns: ['**/*.{md,mdx}', '!viewer/**/*.md'] },
		{ patterns: ['!viewer/**/*.md', '**/*.{md,mdx}'] },
	])('honors exclusions in either order with $patterns', ({ patterns }) => {
		const matches = createDocsMatcher(patterns);
		expect(['viewer/README.md', 'guides/page.mdx'].filter((path) => matches(path))).toEqual([
			'guides/page.mdx',
		]);
	});
	it('excludes a directory without excluding similarly named siblings', () => {
		const matches = createDocsMatcher(['**/*.md', '!viewer']);
		expect(matches('viewer/nested/page.md')).toBe(false);
		expect(matches('viewer-other/page.md')).toBe(true);
	});
	it('keeps a negative extglob as an inclusion pattern', () => {
		const matches = createDocsMatcher(['!(viewer)/**/*.md']);
		expect(matches('guides/page.md')).toBe(true);
		expect(matches('viewer/page.md')).toBe(false);
	});
	it.each([{ patterns: [] }, { patterns: [''] }, { patterns: ['!viewer/**/*.md'] }])(
		'selects nothing without an inclusion in $patterns',
		({ patterns }) => {
			expect(createDocsMatcher(patterns)('page.md')).toBe(false);
		},
	);
	it('rejects non-Markdown files even for a wildcard', () => {
		expect(createDocsMatcher(['**/*'])('page.txt')).toBe(false);
	});
});
