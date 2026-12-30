import { describe, expect, it } from 'vitest';
import { markdownBody } from './parse-markdown';
import { readMetadata } from './read-frontmatter';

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

		expect(readMetadata(source).title).toBe(title);
		expect(readMetadata(source).slug).toBe(slug);
	});

	it.each([
		{
			format: 'CRLF frontmatter with a byte order mark',
			source: '\uFEFF---\r\ntitle: Hidden metadata\r\n---\r\n\r\n# Visible\r\n',
		},
		{ format: 'TOML frontmatter', source: '+++\ntitle = "Hidden"\n+++\n\n# Visible\n' },
		{
			format: 'a blank line and YAML frontmatter',
			source: '\n---\ntitle: Hidden\n---\n# Visible\n',
		},
	])('preserves only the body at its original line after $format', ({ source }) => {
		expect(markdownBody(source)).toMatchObject({
			type: 'root',
			children: [
				{
					type: 'element',
					tagName: 'h1',
					children: [{ type: 'text', value: 'Visible' }],
					position: { start: { line: 5 }, end: { line: 5 } },
				},
			],
		});
	});
});
