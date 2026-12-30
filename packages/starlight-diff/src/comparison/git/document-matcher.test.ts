import { describe, expect, it } from 'vitest';
import { createDocsMatcher } from './document-matcher';

describe('document selection', () => {
	it.each<[string[] | undefined, string, boolean]>([
		[undefined, 'guide.markdown', true],
		[undefined, 'guide.mdown', true],
		[undefined, 'guide.mkdn', true],
		[undefined, 'guide.mkd', true],
		[undefined, 'guide.mdwn', true],
		[undefined, '.draft.md', true],
		[undefined, 'nested/.draft.md', true],
		[undefined, '.draft.MD', false],
		[undefined, 'page.mdoc', false],
		[undefined, '.hidden/page.md', false],
		[undefined, 'nested/.hidden/page.md', false],
		[undefined, '_private.md', false],
		[undefined, 'nested/_private.mdx', false],
		[['**/*.md'], 'nested/page.md', true],
		[['**/*.md'], 'nested/page.mdx', false],
		[['**/*.md'], 'nested/page.MD', false],
		[['**/*.md'], '.hidden/page.md', false],
		[['**/*.md'], 'notes/.hidden.md', false],
		[['**/*.{md,mdx}', '!viewer/**/*.md'], 'viewer/README.md', false],
		[['!viewer/**/*.md', '**/*.{md,mdx}'], 'viewer/README.md', false],
		[['**/*.{md,mdx}', '!viewer/**/*.md'], 'guides/page.mdx', true],
		[['**/*.md', '!viewer'], 'viewer/nested/page.md', false],
		[['**/*.md', '!viewer'], 'viewer-other/page.md', true],
		[['!(viewer)/**/*.md'], 'guides/page.md', true],
		[['!(viewer)/**/*.md'], 'viewer/page.md', false],
		[[], 'page.md', false],
		[[''], 'page.md', false],
		[['!viewer/**/*.md'], 'page.md', false],
		[['**/*'], 'page.txt', false],
	])('matches docsPattern %j against %s as %s', (pattern, path, expected) => {
		expect(createDocsMatcher(pattern)(path)).toBe(expected);
	});
});
