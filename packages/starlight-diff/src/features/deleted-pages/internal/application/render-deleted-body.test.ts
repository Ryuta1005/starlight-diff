import { describe, expect, it } from 'vitest';
import { markdownBody } from '../../../../shared/markup/api';
import { renderDeletedBody } from './render-deleted-body';

describe('deleted Markdown rendering', () => {
	it('keeps the old ordered list start but removes interactive content and external references', () => {
		const old = '4. [Review](https://example.com)\n5. ![Image](/old.png)';
		expect(renderDeletedBody(markdownBody(old)).html).toBe(
			'<ol start="4">\n<li>Review</li>\n<li>Image</li>\n</ol>',
		);
	});
	it('renders static historical text and uses matching anchors in the table of contents', () => {
		const source =
			'---\ntitle: Removed guide\n---\n\n## Archive **overview**\n\n' +
			'[Former link](/old) and ![Former image](/old.png).\n\n' +
			'- [x] Former task\n\n' +
			'> ### Nested heading\n\n' +
			'<em>Raw HTML</em>\n';

		expect(renderDeletedBody(markdownBody(source))).toEqual({
			html:
				'<h2 id="section-1">Archive <strong>overview</strong></h2>\n' +
				'<p>Former link and Former image.</p>\n' +
				'<ul>\n<li> Former task</li>\n</ul>\n' +
				'<blockquote>\n<h3 id="section-2">Nested heading</h3>\n</blockquote>\n' +
				'<p>Raw HTML</p>',
			headings: [
				{ depth: 2, slug: 'section-1', text: 'Archive overview' },
				{ depth: 3, slug: 'section-2', text: 'Nested heading' },
			],
		});
	});
});
