import { describe, expect, it } from 'vitest';
import { markdownBody } from './removed-content';

describe('Git coordinates of historical content', () => {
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
