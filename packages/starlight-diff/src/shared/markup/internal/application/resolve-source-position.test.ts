import { expect, it } from 'vitest';
import { lineOffset } from './resolve-source-position';

it.each([
	['guide.md', 'Text\n\n---\nMore', 0],
	['guide.md', '\n\nText', 2],
	['guide.md', '\uFEFF---\r\ntitle: Test\r\n---\r\n\r\nText', 4],
	['guide.md', '---\ntitle: Test\n---\nText', 3],
	['guide.md', '+++\ntitle = "Test"\n+++\nText', 3],
	['guide.md', '\n---\ntitle: Test\n---\nText', 4],
	['guide.mdx', '---\ntitle: Test\n---\n\nText', 0],
] as const)('counts the prefix removed from %s (%j)', (path, source, expected) => {
	expect(lineOffset(path, source)).toBe(expected);
});
