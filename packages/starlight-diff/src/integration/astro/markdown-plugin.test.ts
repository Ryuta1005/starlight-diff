import { markdownToHtml } from 'satteri';
import { expect, it } from 'vitest';
import { sourcePositions } from './markdown-plugin';

const docs = new URL('file:///project/docs/');
const positions = sourcePositions('/project/docs');
it('marks source ranges, the original ordered list start and the wrapper around highlighted code', async () => {
	const { html } = await markdownToHtml('## Heading\n\n4. Item\n\n```js\nx\n```\n\n1. Default', {
		fileURL: new URL('page.md', docs),
		hastPlugins: [positions],
	});
	expect(html).toContain('<h2 data-sl-lines="1-1">Heading</h2>');
	expect(html).toContain('<ol start="4" data-sl-lines="3-3" data-sl-start="4">');
	expect(html).toContain('<li data-sl-lines="3-3">Item</li>');
	expect(html).toContain('<div data-sl-lines="5-7"><pre>');
	expect(html).toContain('<ol data-sl-lines="9-9" data-sl-start="1">');
});
it.each([
	undefined,
	new URL('https://example.org/page.md'),
	new URL('../docs-other/page.md', docs),
])('leaves unrelated content untouched (%s)', (fileURL) => {
	expect(positions({ fileURL })).toBeUndefined();
});
