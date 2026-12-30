import { parseFrontmatter } from 'astro/markdown';
import { describe, expect, it, vi } from 'vitest';
import { readMetadata } from './read-deleted-metadata';

vi.mock('astro/markdown', { spy: true });
describe('archived Markdown metadata', () => {
	it.each([
		{ frontmatter: 'title: " Review "\nslug: " ja/review "', title: 'Review', slug: ' ja/review ' },
		{ frontmatter: 'title: 123\nslug: false', title: undefined, slug: undefined },
		{ frontmatter: 'title: "   "\nslug: "   "', title: undefined, slug: '   ' },
		{ frontmatter: 'title: Guide\nslug: 123', title: 'Guide', slug: '123' },
		{ frontmatter: 'title: Guide\nslug: 0', title: 'Guide', slug: undefined },
		{ frontmatter: 'title: [unterminated\nslug: archived', title: undefined, slug: undefined },
	])('reads title and slug from $frontmatter', ({ frontmatter, title, slug }) => {
		const source = `---\n${frontmatter}\n---\nBody.\n`;

		expect(readMetadata(source)).toEqual({ title, slug });
	});

	it('uses the path fallback when historical YAML references a missing anchor', () => {
		expect(readMetadata('---\ntitle: *missing\n---\nBody')).toEqual({});
	});

	it('uses no label or slug for malformed historical TOML', () => {
		expect(readMetadata('+++\ntitle = [\n+++\nBody')).toEqual({});
	});
});
it('propagates unexpected parser failures', () => {
	const parser = vi.mocked(parseFrontmatter).mockImplementationOnce(() => {
		throw new Error('unexpected failure');
	});
	expect(() => readMetadata('Body')).toThrow('unexpected failure');
	expect(parser).toHaveBeenCalledWith('Body');
});
