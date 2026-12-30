import { describe, expect, it } from 'vitest';
import { markdownBody } from '../../../markup/parse-markdown';
import { readMetadata } from '../../../markup/read-frontmatter';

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

	it('preserves body line positions after CRLF frontmatter with a byte order mark', () => {
		const source = '\uFEFF---\r\ntitle: Hidden metadata\r\n---\r\n\r\n# Visible\r\n';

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
