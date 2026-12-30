import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { renderBodyDiff } from './render-body-diff';

function replace(before: string, html: string, oldCount = 1, newCount = oldCount) {
	return renderBodyDiff(html, {
		before,
		lineOffset: 0,
		ranges: [
			{
				before: { start: oldCount === 0 ? 1 : 0, end: (oldCount === 0 ? 1 : 0) + oldCount },
				after: { start: newCount === 0 ? 1 : 0, end: (newCount === 0 ? 1 : 0) + newCount },
			},
		],
	});
}

// Decorations must preserve every current element, attribute and text node.
function expectCurrentBlocks(result: string, html: string) {
	const fragment = JSDOM.fragment(result);
	const current = Array.from(fragment.children).filter(
		(node) => !node.classList.contains('starlight-diff-removed'),
	);
	const expected = JSDOM.fragment(html);
	expect(current).toHaveLength(expected.childElementCount);
	for (const node of current) {
		expect(node.classList.contains('starlight-diff-added')).toBe(true);
		node.classList.remove('starlight-diff-added');
		if (!node.className) node.removeAttribute('class');
	}
	expect(current.map((node) => node.outerHTML)).toEqual(
		Array.from(expected.children, (node) => node.outerHTML),
	);
}

describe('rendering a document', () => {
	it('preserves the exact Starlight slot when marking the whole page', () => {
		const html = '<h2 id="added">Added</h2><p data-origin="current">New paragraph.</p>';
		expect(renderBodyDiff(html, 'new-page')).toBe(
			`${html}<span hidden data-starlight-diff-new></span>`,
		);
	});
	it('leaves the slot unchanged when there are no edits', () => {
		const html = "<p data-sl-lines='1-1'>Untouched</p>";
		expect(renderBodyDiff(html, { before: 'Untouched', ranges: [], lineOffset: 0 })).toBe(html);
	});
	it('does not draw a border for an empty new page', () => {
		expect(renderBodyDiff(' \n', 'new-page')).toBe(' \n');
	});
	it('marks a heading wrapper and Expressive Code without an extra container', () => {
		const html =
			'<div class="sl-heading-wrapper"><h2 data-sl-lines="1-1" id="deploy">Deploy</h2></div>\n' +
			'<div data-sl-lines="3-5"><div class="expressive-code"><pre><code>npm run build</code></pre></div></div>';
		const result = renderBodyDiff(html, {
			before: '',
			lineOffset: 4,
			ranges: [{ before: { start: 0, end: 0 }, after: { start: 4, end: 9 } }],
		});
		expect(result).toBe(
			'<div class="sl-heading-wrapper starlight-diff-added"><h2 data-sl-lines="1-1" id="deploy">Deploy</h2></div>\n' +
				'<div data-sl-lines="3-5" class="starlight-diff-added"><div class="expressive-code"><pre><code>npm run build</code></pre></div></div>',
		);
	});
	it('preserves custom markup with an invalid line interval', () => {
		const html = '<aside data-sl-lines="3-1">Unrelated</aside>';
		expect(replace('Old', html)).toBe(html);
	});
	it('keeps separate deletions in order at the same heading boundary', () => {
		const heading = '<h3 data-sl-lines="5-5">More</h3>';
		const result = renderBodyDiff(`<h2 data-sl-lines="1-1">Setup</h2>${heading}`, {
			before: '## Setup\n\nFirst\n\nSecond\n\n### More',
			lineOffset: 0,
			ranges: [
				{ before: { start: 2, end: 3 }, after: { start: 2, end: 2 } },
				{ before: { start: 4, end: 5 }, after: { start: 3, end: 3 } },
			],
		});
		expect(result).toContain(`<p>First</p><p>Second</p></div>${heading}`);
	});
	it('leaves unrelated unmarked output from a custom renderer alone', () => {
		const html = '<!-- custom --><aside>Replacement content</aside>';
		expect(replace('Before.', html)).toBe(html);
	});
	it('does not mark untouched paragraphs when only frontmatter changes', () => {
		const before = '---\ntitle: Old\n---\n\n## Keep this\n';
		const html = '<h2 data-sl-lines="1-1">Keep this</h2>';
		expect(
			renderBodyDiff(html, {
				before,
				lineOffset: 4,
				ranges: [{ before: { start: 1, end: 2 }, after: { start: 1, end: 2 } }],
			}),
		).toBe(html);
	});
	it('marks only the intended repeated paragraph', () => {
		const html =
			'<h2 data-sl-lines="1-1">Section</h2><p data-sl-lines="3-3">Repeat.</p><p data-sl-lines="5-6">Repeat.\nLine two.</p><p data-sl-lines="8-8">Repeat.</p>';
		const result = renderBodyDiff(html, {
			before: '## Section\n\nRepeat.\nLine two.\n\nRepeat.',
			lineOffset: 0,
			ranges: [
				{ before: { start: 2, end: 2 }, after: { start: 2, end: 4 } },
				{ before: { start: 5, end: 6 }, after: { start: 7, end: 8 } },
			],
		});
		expect(result).toBe(
			'<h2 data-sl-lines="1-1">Section</h2><p data-sl-lines="3-3" class="starlight-diff-added">Repeat.</p><p data-sl-lines="5-6">Repeat.\nLine two.</p><p data-sl-lines="8-8">Repeat.</p>',
		);
	});
	it('restores an inert deletion before the next heading', () => {
		const before = 'Before\n\n## Old\n\n[Link](/old) ![Image](/old.png)\n\n## Next';
		const html = '<p data-sl-lines="1-1">Before</p><h2 data-sl-lines="3-3">Next</h2>';
		expect(
			renderBodyDiff(html, {
				before,
				lineOffset: 0,
				ranges: [{ before: { start: 2, end: 6 }, after: { start: 2, end: 2 } }],
			}),
		).toBe(
			'<p data-sl-lines="1-1">Before</p><div class="starlight-diff-removed" data-pagefind-ignore><h2>Old</h2><p>Link Image</p></div><h2 data-sl-lines="3-3">Next</h2>',
		);
	});
	it('restores the last paragraph even when replaced with a blank line', () => {
		expect(replace('Retired', '')).toBe(
			'<div class="starlight-diff-removed" data-pagefind-ignore><p>Retired</p></div>',
		);
	});
	it('restores deleted content at the end of the document', () => {
		const html = '<h2 data-sl-lines="1-1">Keep</h2>';
		expect(
			renderBodyDiff(html, {
				before: '## Keep\n\nRetired',
				lineOffset: 0,
				ranges: [{ before: { start: 1, end: 3 }, after: { start: 1, end: 1 } }],
			}),
		).toBe(`${html}<div class="starlight-diff-removed" data-pagefind-ignore><p>Retired</p></div>`);
	});
});
describe('paragraphs', () => {
	it('preserves inline markup and handles edits to multiple lines in one paragraph', () => {
		const result = renderBodyDiff(
			'<p data-sl-lines="1-3">New start\nKeep\nNew <strong>end</strong>.</p>',
			{
				before: 'Old start\nKeep\nOld **end**.',
				lineOffset: 0,
				ranges: [
					{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } },
					{ before: { start: 2, end: 3 }, after: { start: 2, end: 3 } },
				],
			},
		);
		const edit =
			'<del class="starlight-diff-inline-removed" data-pagefind-ignore>Old</del><span class="starlight-diff-inline-added">New</span>';
		expect(result).toBe(
			`<p data-sl-lines="1-3">${edit} start\nKeep\n${edit} <strong>end</strong>.</p>`,
		);
	});
	it('leaves an inline comment in place and removes only historical text', () => {
		expect(replace('Use <!-- old -->22', '<p data-sl-lines="1-1">Use <!-- current -->24</p>')).toBe(
			'<p data-sl-lines="1-1">Use <!-- current --><del class="starlight-diff-inline-removed" data-pagefind-ignore>22</del><span class="starlight-diff-inline-added">24</span></p>',
		);
	});
	it('keeps current smart punctuation, attributes and inline formatting', () => {
		const before = 'Use **Node.js 22** for "local" preview.';
		const html =
			'<p class="article-copy" data-origin="current" data-sl-lines="1-1">Use <strong>Node.js 24</strong> for “local” preview.</p>';
		expect(replace(before, html)).toBe(
			'<p class="article-copy" data-origin="current" data-sl-lines="1-1">Use <strong>Node.js <del class="starlight-diff-inline-removed" data-pagefind-ignore>22</del><span class="starlight-diff-inline-added">24</span></strong> for “local” preview.</p>',
		);
	});
	it('preserves the current paragraph when image alternative text is edited', () => {
		const html = '<p data-sl-lines="1-1">See <img src="/preview.png" alt="new preview">.</p>';
		const result = replace('See ![old preview](/preview.png).', html);
		expect(result).toContain('<p>See old preview.</p>');
		expectCurrentBlocks(result, html);
		expect(result.match(/<img/g)).toHaveLength(1);
	});
	it('preserves rendered smart quotes when only their source spelling changes', () => {
		const html = '<p data-sl-lines="1-1">Say “hello”.</p>';
		expect(replace('Say "hello".', html)).toBe(html);
	});
	it('renders removed words after the final text node in a legacy slot', () => {
		expect(
			replace('Read the **guide** before deployment.', '<p>Read the <strong>guide</strong></p>'),
		).toBe(
			'<p>Read the <strong>guide</strong><del class="starlight-diff-inline-removed" data-pagefind-ignore> before deployment.</del></p>',
		);
	});
	it('preserves inline comments when a paragraph only changes formatting', () => {
		const html = '<p data-sl-lines="1-1"><strong>Keep</strong><!-- note --></p>';
		expectCurrentBlocks(replace('Keep', html), html);
	});
	it('still detects a changed link target when the renderer converted quotes', () => {
		const html = '<p data-sl-lines="1-1">Read “this” <a href="/new">guide</a></p>';
		const result = replace('Read "this" [guide](/old)', html);
		expect(result).toContain('starlight-diff-removed');
		expectCurrentBlocks(result, html);
		expect(result).not.toContain('/old');
	});
	it('shows both blocks when only the link target changes', () => {
		const html = '<p data-sl-lines="1-1"><a href="/new">Guide</a></p>';
		expect(replace('[Guide](/old)', html)).toBe(
			'<div class="starlight-diff-removed" data-pagefind-ignore><p>Guide</p></div>' +
				'<p data-sl-lines="1-1" class="starlight-diff-added"><a href="/new">Guide</a></p>',
		);
	});
	it('keeps old words outside the new link even across formatting boundaries', () => {
		const result = replace(
			'See [Old](/old).',
			'<p data-sl-lines="1-1">See <a href="/new"><strong>Ne</strong>w</a>.</p>',
		);
		expect(result).toContain('Old</del><a href="/new"><strong>');
		expect(result).toMatch(/>Ne<.+>w<.+<\/a>/);
		expect(result).not.toContain('/old');
	});
	it('uses blocks when a removed word would become part of a link', () => {
		const html = '<p data-sl-lines="1-1"><a href="/new">Step two</a></p>';
		const result = replace('[Step one](/old)', html);
		expect(result).toContain('<p>Step one</p>');
		expectCurrentBlocks(result, html);
		expect(result).not.toContain('<del');
	});
});
describe('ambiguous paragraph edits', () => {
	it.each([
		{
			name: 'a heading change',
			before: '## Old\n\nUse 22.',
			previousHtml: '<h2>Old</h2><p>Use 22.</p>',
			html: '<blockquote data-sl-lines="1-1">Intro</blockquote><p data-sl-lines="3-3">Use 24.</p>',
			oldCount: 3,
			newCount: 3,
		},
		{
			name: 'two surrounding additions',
			before: 'Use 22.',
			previousHtml: '<p>Use 22.</p>',
			html: '<p data-sl-lines="1-1">Intro.</p><p data-sl-lines="3-3">Use 24.</p><p data-sl-lines="5-5">Tail.</p>',
			oldCount: 1,
			newCount: 5,
		},
		{
			name: 'a preceding deletion',
			before: 'Intro.\n\nUse 22.',
			previousHtml: '<p>Intro.</p><p>Use 22.</p>',
			html: '<p data-sl-lines="1-1">Use 24.</p>',
			oldCount: 3,
			newCount: 1,
		},
	])(
		'shows both groups without pairing words for $name',
		({ before, previousHtml, html, oldCount, newCount }) => {
			const result = replace(before, html, oldCount, newCount);
			expect(result).toContain(previousHtml);
			expectCurrentBlocks(result, html);
			expect(result.indexOf(previousHtml)).toBeLessThan(result.indexOf('starlight-diff-added'));
			expect(result).not.toContain('starlight-diff-inline');
		},
	);
});
describe('additions to existing lists', () => {
	it('marks complete direct items across blank lines, nesting and multiple hunks', () => {
		const html =
			'<section><ul data-sl-lines="1-7"><li data-sl-lines="1-1">A</li>\n' +
			'<li data-sl-lines="2-3" class="task">New<ul><li data-sl-lines="3-3">Child</li></ul></li>' +
			'<li data-sl-lines="5-5">More</li><li data-sl-lines="6-6">B</li><li data-sl-lines="7-7">Last</li></ul></section>';
		const result = renderBodyDiff(html, {
			before: '---\ntitle: Test\n---\n- A\n- B',
			lineOffset: 3,
			ranges: [
				{ before: { start: 4, end: 4 }, after: { start: 4, end: 8 } },
				{ before: { start: 5, end: 5 }, after: { start: 9, end: 10 } },
			],
		});
		expect(result).toBe(
			html
				.replace('class="task"', 'class="task starlight-diff-added"')
				.replace('>More', ' class="starlight-diff-added">More')
				.replace('>Last', ' class="starlight-diff-added">Last'),
		);
	});
	it.each([
		{ case: 'continuation of an existing item', items: '<li data-sl-lines="1-2">Keep\nmore</li>' },
		{
			case: 'a nested item alone',
			items: '<li data-sl-lines="1-2">Keep<ul><li data-sl-lines="2-2">Nested</li></ul></li>',
		},
		{ case: 'missing positions', items: '<li data-sl-lines="1-1">Keep</li><li>New</li>' },
	])('keeps both lists for $case', ({ items }) => {
		const html = `<ul data-sl-lines="1-2">${items}</ul>`;
		const result = renderBodyDiff(html, {
			before: '- Keep',
			lineOffset: 0,
			ranges: [{ before: { start: 1, end: 1 }, after: { start: 1, end: 2 } }],
		});
		expect(result.replaceAll('\n', '')).toContain('<ul><li>Keep</li></ul>');
		expectCurrentBlocks(result, html);
		expect(result).toContain('starlight-diff-removed');
	});
});
describe('whole list changes', () => {
	it('shows both lists without touching reversed numbering, explicit values or links', () => {
		const html =
			'<ol data-sl-lines="1-2" start="4" reversed><li value="7"><a href="/now">Keep</a></li><li>New</li></ol>';
		const result = replace('4. Old\n5. Keep', html, 2);
		expect(result.replaceAll('\n', '')).toContain('<ol start="4"><li>Old</li><li>Keep</li></ol>');
		expectCurrentBlocks(result, html);
		expect(result.match(/value=/g)).toHaveLength(1);
	});
	it('uses the entire list when a deletion follows an insertion', () => {
		const html =
			'<ul data-sl-lines="1-2"><li data-sl-lines="1-1">New</li><li data-sl-lines="2-2">Keep</li></ul>';
		const result = renderBodyDiff(html, {
			before: '- Keep\n- Old',
			lineOffset: 0,
			ranges: [
				{ before: { start: 0, end: 0 }, after: { start: 0, end: 1 } },
				{ before: { start: 1, end: 2 }, after: { start: 2, end: 2 } },
			],
		});
		expect(result.replaceAll('\n', '')).toContain('<ul><li>Keep</li><li>Old</li></ul>');
		expectCurrentBlocks(result, html);
	});
});
