import { describe, expect, it } from 'vitest';
import { renderBodyDiff } from './render-body-diff';

function replace(before: string, html: string, oldCount = 1, newCount = oldCount) {
	return renderBodyDiff(html, {
		before,
		lineOffset: 0,
		ranges: [{ oldStart: 1, oldCount, newStart: 1, newCount }],
	});
}

describe('rendering a document', () => {
	it('preserves the exact Starlight slot inside the new page wrapper', () => {
		const html = '<h2 id="added">Added</h2><p data-origin="current">New paragraph.</p>';
		expect(renderBodyDiff(html, 'new-page')).toBe(
			'<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">' +
				html +
				'</div>',
		);
	});
	it('leaves the slot unchanged when there are no edits', () => {
		const html = "<p data-sl-lines='1-1'>Untouched</p>";
		expect(renderBodyDiff(html, { before: 'Untouched', ranges: [], lineOffset: 0 })).toBe(html);
	});
	it('does not draw a border for an empty new page', () => {
		expect(renderBodyDiff(' \n', 'new-page')).toBe(' \n');
	});
	it('groups an added heading and Expressive Code including their surrounding markup', () => {
		const html =
			'<div class="sl-heading-wrapper"><h2 data-sl-lines="1-1" id="deploy">Deploy</h2></div>\n' +
			'<div data-sl-lines="3-5"><div class="expressive-code"><pre><code>npm run build</code></pre></div></div>';
		const result = renderBodyDiff(html, {
			before: '',
			lineOffset: 4,
			ranges: [{ oldStart: 0, oldCount: 0, newStart: 5, newCount: 5 }],
		});
		expect(result).toBe(
			'<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">' +
				html +
				'</div>',
		);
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
				ranges: [{ oldStart: 2, oldCount: 1, newStart: 2, newCount: 1 }],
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
				{ oldStart: 2, oldCount: 0, newStart: 3, newCount: 2 },
				{ oldStart: 6, oldCount: 1, newStart: 8, newCount: 1 },
			],
		});
		expect(result).toBe(
			'<h2 data-sl-lines="1-1">Section</h2><div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper"><p data-sl-lines="3-3">Repeat.</p></div><p data-sl-lines="5-6">Repeat.\nLine two.</p><p data-sl-lines="8-8">Repeat.</p>',
		);
	});
	it('restores an inert deletion before the next heading', () => {
		const before = 'Before\n\n## Old\n\n[Link](/old) ![Image](/old.png)\n\n## Next';
		const html = '<p data-sl-lines="1-1">Before</p><h2 data-sl-lines="3-3">Next</h2>';
		expect(
			renderBodyDiff(html, {
				before,
				lineOffset: 0,
				ranges: [{ oldStart: 3, oldCount: 4, newStart: 2, newCount: 0 }],
			}),
		).toBe(
			'<p data-sl-lines="1-1">Before</p><div class="starlight-diff-removed" data-starlight-diff-toggle="removed-block" data-pagefind-ignore><h2>Old</h2><p>Link Image</p></div><h2 data-sl-lines="3-3">Next</h2>',
		);
	});
	it('restores the last paragraph even when replaced with a blank line', () => {
		expect(replace('Retired', '')).toBe(
			'<div class="starlight-diff-removed" data-starlight-diff-toggle="removed-block" data-pagefind-ignore><p>Retired</p></div>',
		);
	});
	it('restores deleted content at the end of the document', () => {
		const html = '<h2 data-sl-lines="1-1">Keep</h2>';
		expect(
			renderBodyDiff(html, {
				before: '## Keep\n\nRetired',
				lineOffset: 0,
				ranges: [{ oldStart: 2, oldCount: 2, newStart: 1, newCount: 0 }],
			}),
		).toBe(
			html +
				'<div class="starlight-diff-removed" data-starlight-diff-toggle="removed-block" data-pagefind-ignore><p>Retired</p></div>',
		);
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
					{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 1 },
					{ oldStart: 3, oldCount: 1, newStart: 3, newCount: 1 },
				],
			},
		);
		const edit =
			'<del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed" data-pagefind-ignore>Old</del><ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">New</ins>';
		expect(result).toBe(
			`<p data-sl-lines="1-3">${edit} start\nKeep\n${edit} <strong>end</strong>.</p>`,
		);
	});
	it('leaves an inline comment in place and removes only historical text', () => {
		expect(replace('Use <!-- old -->22', '<p data-sl-lines="1-1">Use <!-- current -->24</p>')).toBe(
			'<p data-sl-lines="1-1">Use <!-- current --><del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed" data-pagefind-ignore>22</del><ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">24</ins></p>',
		);
	});
	it('keeps current smart punctuation, attributes and inline formatting', () => {
		const before = 'Use **Node.js 22** for "local" preview.';
		const html =
			'<p class="article-copy" data-origin="current" data-sl-lines="1-1">Use <strong>Node.js 24</strong> for “local” preview.</p>';
		expect(replace(before, html)).toBe(
			'<p class="article-copy" data-origin="current" data-sl-lines="1-1">Use <strong>Node.js <del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed" data-pagefind-ignore>22</del><ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">24</ins></strong> for “local” preview.</p>',
		);
	});
	it('preserves the current paragraph when image alternative text is edited', () => {
		const html = '<p data-sl-lines="1-1">See <img src="/preview.png" alt="new preview">.</p>';
		const result = replace('See ![old preview](/preview.png).', html);
		expect(result).toContain('<p>See old preview.</p>');
		expect(result).toContain(html);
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
			'<p>Read the <strong>guide</strong><del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed" data-pagefind-ignore> before deployment.</del></p>',
		);
	});
	it('still detects a changed link target when the renderer converted quotes', () => {
		const html = '<p data-sl-lines="1-1">Read “this” <a href="/new">guide</a></p>';
		const result = replace('Read "this" [guide](/old)', html);
		expect(result).toContain('starlight-diff-removed');
		expect(result).toContain(html);
		expect(result).not.toContain('/old');
	});
	it('shows both blocks when only the link target changes', () => {
		const html = '<p data-sl-lines="1-1"><a href="/new">Guide</a></p>';
		expect(replace('[Guide](/old)', html)).toBe(
			'<div class="starlight-diff-removed" data-starlight-diff-toggle="removed-block" data-pagefind-ignore><p>Guide</p></div>' +
				'<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">' +
				html +
				'</div>',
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
		expect(result).toContain(html);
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
			expect(result).toContain(html);
			expect(result.indexOf(previousHtml)).toBeLessThan(result.indexOf(html));
			expect(result).not.toContain('starlight-diff-inline');
		},
	);
});
describe('lists', () => {
	it('marks only the new item at the end of an existing list in a component', () => {
		const html =
			'<section><ol class="sl-steps" data-sl-lines="1-2"><li>Existing item</li><li>Added item</li></ol></section>';
		expect(
			renderBodyDiff(html, {
				before: '1. Existing item',
				lineOffset: 0,
				ranges: [{ oldStart: 1, oldCount: 0, newStart: 2, newCount: 1 }],
			}),
		).toBe(
			'<section><ol class="sl-steps" data-sl-lines="1-2"><li>Existing item</li><li class="starlight-diff-added" data-starlight-diff-toggle="added-item">Added item</li></ol></section>',
		);
	});
	it('preserves a reversed numbered list with an explicit value through deletion and addition', () => {
		const html = replace(
			'1. Old\n2. Keep\n3. End',
			'<ol data-sl-lines="1-3" reversed><li>New</li><li value="7">Keep</li><li>End</li></ol>',
		);
		expect(html).toBe(
			'<ol data-sl-lines="1-3" reversed><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Old</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="added-item" value="3" class="starlight-diff-added">New</li>' +
				'<li value="7" data-starlight-diff-original-value="7" data-starlight-diff-original-value-present="true" data-starlight-diff-toggle="list-item">Keep</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="6">End</li></ol>',
		);
	});
	it('keeps the default first number after the first ordered item is deleted', () => {
		const result = renderBodyDiff('<ol data-sl-lines="1-1"><li>Keep</li></ol>', {
			before: '1. Remove\n1. Keep',
			lineOffset: 0,
			ranges: [{ oldStart: 1, oldCount: 1, newStart: 0, newCount: 0 }],
		});
		expect(result).toBe(
			'<ol data-sl-lines="1-1"><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Remove</li><li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="1">Keep</li></ol>',
		);
	});
	it('preserves existing item numbers and metadata when deleting an ordered item', () => {
		const html = replace(
			'4. Remove this\n5. Keep this\n6. Keep this too',
			'<ol data-sl-lines="1-2" start="4" data-origin="current"><li class="current-item" data-origin="item">Keep this</li><li>Keep this too</li></ol>',
			3,
			2,
		);
		expect(html).toBe(
			'<ol data-sl-lines="1-2" start="4" data-origin="current"><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Remove this</li>' +
				'<li class="current-item" data-origin="item" data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="4">Keep this</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="5">Keep this too</li></ol>',
		);
	});
	it('keeps unordered items unnumbered', () => {
		expect(
			replace(
				'- Keep\n- Remove',
				'<ul data-sl-lines="1-2"><li>Keep</li><li class="task">Add</li></ul>',
				2,
			),
		).toBe(
			'<ul data-sl-lines="1-2"><li>Keep</li><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Remove</li><li class="task starlight-diff-added" data-starlight-diff-toggle="added-item">Add</li></ul>',
		);
	});
	it.each([
		[1, 4],
		[0, 1],
		[1, 0],
	])('shows the change from %i to %i before the list', (before, after) => {
		const html = `<ol data-sl-lines="1-1" data-sl-start="${after}" start="${after}"><li>Keep</li></ol>`;
		expect(replace(`${before}. Keep`, html)).toBe(
			'<span class="starlight-diff-list-start-change" data-starlight-diff-toggle="list-start-change" data-pagefind-ignore>' +
				`<del class="starlight-diff-inline-removed">${before} →</del><ins class="starlight-diff-inline-added">${after}</ins></span>` +
				html,
		);
	});
	it.each([
		'<ol data-sl-lines="1-1" data-sl-start="4" start="7"><li>Keep</li></ol>',
		'<ol data-sl-lines="1-1" data-sl-start="4" start="4" reversed><li>Keep</li></ol>',
		'<ol data-sl-lines="1-1" data-sl-start="4" start="4"><li value="7">Keep</li></ol>',
	])('leaves an incompatible customized list untouched: %s', (html) => {
		expect(replace('1. Keep', html)).toBe(html);
	});
});
