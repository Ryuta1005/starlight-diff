import { assert, describe, expect, it } from 'vitest';
import { planBodyDiff as planBlocks } from '../../comparison/domain/plan-body-diff.js';
import { markdownReader } from '../../comparison/infrastructure/markdown/markdown-reader.js';
import { renderBodyDiff } from './render-body-diff.js';

function planBodyDiff(before: string | undefined, after: string) {
	return planBlocks(before, after, markdownReader.readBlocks);
}

describe('body differences', () => {
	it('matches a Starlight heading and Expressive Code block when a section is added', () => {
		const source = '## Deploy\n\n```sh\nnpm run build\nnpm run preview\n```\n';
		const diff = planBodyDiff('', source);
		assert.isDefined(diff);
		const html =
			'<div class="sl-heading-wrapper"><h2 id="deploy">Deploy</h2></div>\n' +
			'<div class="expressive-code"><pre><code>' +
			'<span class="ec-line"><span class="code">npm run build</span></span>' +
			'<span class="ec-line">npm run preview</span></code></pre></div>';

		expect(renderBodyDiff(html, diff)).toBe(
			`<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">${html}</div>`,
		);
	});

	it('leaves the rendered source untouched when its edited Markdown block cannot be matched', () => {
		const diff = planBodyDiff('Before.\n', 'After.\n');
		assert.isDefined(diff);
		const html = '<!-- from a custom renderer --><aside>Replacement content</aside>';

		expect(renderBodyDiff(html, diff)).toBe(html);
	});

	it('keeps the rendered paragraph when the changed words are inside image alt text', () => {
		const diff = planBodyDiff(
			'See ![old preview](/preview.png).',
			'See ![new preview](/preview.png).',
		);
		assert.isDefined(diff);
		const html = '<p>See <img src="/preview.png" alt="new preview">.</p>';

		expect(renderBodyDiff(html, diff)).toBe(html);
	});

	it('renders removed words at the end of a paragraph after its last current text node', () => {
		const diff = planBodyDiff('Read the **guide** before deployment.', 'Read the **guide**');
		assert.isDefined(diff);

		expect(renderBodyDiff('<p>Read the <strong>guide</strong></p>', diff)).toBe(
			'<p>Read the <strong>guide<del class="starlight-diff-inline-removed" ' +
				'data-starlight-diff-toggle="inline-removed"> before deployment.</del></strong></p>',
		);
	});

	it('keeps a trailing paragraph edit inline after replacing a heading with another block', () => {
		const before = '## Old heading\n\nRead the installation guide for Node.js 22 before deploying.';
		const after =
			'> New introduction\n\nRead the installation guide for Node.js 24 before deploying.';
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		const html = renderBodyDiff(
			'<blockquote><p>New introduction</p></blockquote>' +
				'<p>Read the installation guide for Node.js 24 before deploying.</p>',
			diff,
		);

		expect(html).toContain(
			'data-starlight-diff-toggle="removed-block" data-pagefind-ignore><h2>Old heading</h2>',
		);
		expect(html).toContain('data-starlight-diff-toggle="added-wrapper"><blockquote>');
		expect(html).toContain(
			'<p>Read the installation guide for Node.js ' +
				'<del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed">22</del>' +
				'<ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">24</ins>' +
				' before deploying.</p>',
		);
	});

	it('keeps the rendered smart quotes when the only edit changes their Markdown spelling', () => {
		const diff = planBodyDiff('Say "hello".', 'Say “hello”.');
		assert.isDefined(diff);
		const html = '<p>Say “hello”.</p>';

		expect(renderBodyDiff(html, diff)).toBe(html);
	});

	it('produces no body diff for identical Markdown', () => {
		expect(planBodyDiff('## Same heading\n', '## Same heading\n')).toBeUndefined();
	});

	it('preserves a reversed numbered list with an explicit value through deletion and addition', () => {
		const diff = planBodyDiff('1. Old\n2. Keep\n3. End\n', '1. New\n2. Keep\n3. End\n');
		assert.isDefined(diff);
		const html = '<ol reversed><li>New</li><li value="7">Keep</li><li>End</li></ol>';

		expect(renderBodyDiff(html, diff)).toBe(
			'<ol reversed><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Old</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="added-item" value="3" class="starlight-diff-added">New</li>' +
				'<li value="7" data-starlight-diff-original-value="7" data-starlight-diff-original-value-present="true" data-starlight-diff-toggle="list-item">Keep</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="6">End</li></ol>',
		);
	});

	it('decorates items in an unordered list without assigning ordered-list values', () => {
		const diff = planBodyDiff('- Keep\n- Remove\n', '- Keep\n- Add\n');
		assert.isDefined(diff);

		expect(renderBodyDiff('<ul><li>Keep</li><li class="task">Add</li></ul>', diff)).toBe(
			'<ul><li>Keep</li><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Remove</li>' +
				'<li class="task starlight-diff-added" data-starlight-diff-toggle="added-item">Add</li></ul>',
		);
	});

	it('shows the old and new start numbers when unchanged ordered-list items change start', () => {
		const diff = planBodyDiff(
			'1. Keep this\n2. Keep this too\n',
			'4. Keep this\n5. Keep this too\n',
		);
		assert.isDefined(diff);
		expect(diff).toMatchObject({ edited: [[0, { kind: 'list-start', before: 1, after: 4 }]] });

		expect(
			renderBodyDiff('<ol start="4"><li>Keep this</li><li>Keep this too</li></ol>', diff),
		).toBe(
			'<span class="starlight-diff-list-start-change" data-starlight-diff-toggle="list-start-change" data-pagefind-ignore>' +
				'<del class="starlight-diff-inline-removed">1 →</del>' +
				'<ins class="starlight-diff-inline-added">4</ins>' +
				'</span><ol start="4"><li>Keep this</li><li>Keep this too</li></ol>',
		);
	});

	it.each([
		'<ol start="7"><li>Keep</li></ol>',
		'<ol start="4" reversed><li>Keep</li></ol>',
		'<ol start="4"><li value="7">Keep</li></ol>',
	])(
		'leaves a customized list whose start number is incompatible with the comparison untouched',
		(html) => {
			const diff = planBodyDiff('1. Keep\n', '4. Keep\n');
			assert.isDefined(diff);
			expect(renderBodyDiff(html, diff)).toBe(html);
		},
	);

	it('keeps zero as a valid start value when planning and rendering list changes', () => {
		expect(planBodyDiff('0. Keep\n', '1. Keep\n')).toMatchObject({
			edited: [[0, { kind: 'list-start', before: 0, after: 1 }]],
		});
		const diff = planBodyDiff('1. Keep\n', '0. Keep\n');
		assert.isDefined(diff);
		expect(diff).toMatchObject({ edited: [[0, { kind: 'list-start', before: 1, after: 0 }]] });

		expect(renderBodyDiff('<ol start="0"><li>Keep</li></ol>', diff)).toBe(
			'<span class="starlight-diff-list-start-change" data-starlight-diff-toggle="list-start-change" data-pagefind-ignore>' +
				'<del class="starlight-diff-inline-removed">1 →</del>' +
				'<ins class="starlight-diff-inline-added">0</ins>' +
				'</span><ol start="0"><li>Keep</li></ol>',
		);
	});

	it('keeps a new page with no rendered body undecorated', () => {
		const diff = planBodyDiff(undefined, '---\ntitle: New page\n---\n');
		assert.isDefined(diff);

		expect(renderBodyDiff(' \n', diff)).toBe(' \n');
	});

	it('keeps smart punctuation and inline formatting through a word replacement', () => {
		const before = 'Use **Node.js 22** for "local" preview.\n';
		const after = 'Use **Node.js 24** for "local" preview.\n';
		const html = '<p>Use <strong>Node.js 24</strong> for “local” preview.</p>';
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		expect(renderBodyDiff(html, diff)).toBe(
			'<p>Use <strong>Node.js <del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed">22</del><ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">24</ins></strong> for “local” preview.</p>',
		);
	});

	it('keeps deleted markup inert and ignores frontmatter-only changes', () => {
		const after = '---\ntitle: New\n---\n\n## Keep this\n';
		expect(planBodyDiff(after.replace('New', 'Old'), after)).toBeUndefined();
		const before = `${after}\n[Old link](https://example.invalid) and ![an old image](image.png).\n`;
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		const html = renderBodyDiff('<h2>Keep this</h2>', diff);
		expect(html).toContain('Old link and an old image.');
		expect(html).not.toContain('href=');
		expect(html).not.toContain('<img');
	});

	it('keeps a paragraph replacement inline next to an added section', () => {
		const before = 'Use Node.js 22 for local preview.\n';
		const after = 'Use Node.js 24 for local preview.\n\n## Added\n\nInstall dependencies.\n';
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		const html = renderBodyDiff(
			'<p>Use Node.js 24 for local preview.</p><h2>Added</h2><p>Install dependencies.</p>',
			diff,
		);
		expect(html).toContain(
			'<del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed">22</del><ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">24</ins>',
		);
		expect(html).toContain(
			'<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper"><h2>Added</h2><p>Install dependencies.</p></div>',
		);
		expect(html.match(/Use Node\.js/g)).toHaveLength(1);
	});

	it('shows a paragraph diff when only its link target changes', () => {
		const diff = planBodyDiff('[Guide](/old)\n', '[Guide](/new)\n');
		assert.isDefined(diff);
		expect(renderBodyDiff('<p><a href="/new">Guide</a></p>', diff)).toBe(
			'<div class="starlight-diff-removed" data-starlight-diff-toggle="removed-block" data-pagefind-ignore><p>Guide</p></div>' +
				'<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper"><p><a href="/new">Guide</a></p></div>',
		);
	});

	it('keeps the current item numbers after showing a deletion in an ordered list', () => {
		const before = '4. Remove this\n5. Keep this\n6. Keep this too\n';
		const after = '4. Keep this\n5. Keep this too\n';
		const html = '<ol start="4">\n<li>Keep this</li>\n<li>Keep this too</li>\n</ol>';
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		expect(renderBodyDiff(html, diff)).toBe(
			'<ol start="4"><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Remove this</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="4">Keep this</li>' +
				'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="5">Keep this too</li></ol>',
		);
	});

	it('shows an inserted paragraph when its text also occurs in other blocks', () => {
		const before = '## Section\n\nRepeat.\nLine two.\n\nRepeat.';
		const after = '## Section\n\nRepeat.\n\nRepeat.\nLine two.\n\nRepeat.\n';
		const html = '<h2>Section</h2><p>Repeat.</p><p>Repeat.\nLine two.</p><p>Repeat.</p>';
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		expect(renderBodyDiff(html, diff)).toBe(
			'<h2>Section</h2><div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper"><p>Repeat.</p></div>' +
				'<p>Repeat.\nLine two.</p><p>Repeat.</p>',
		);
	});

	it('adds reversible metadata to generated additions and deletions', () => {
		const diff = planBodyDiff(undefined, '## Added\n\nNew paragraph.\n');
		assert.isDefined(diff);
		expect(
			renderBodyDiff('<h2 id="added">Added</h2><p data-origin="current">New paragraph.</p>', diff),
		).toBe(
			'<div class="starlight-diff-added" data-starlight-diff-toggle="added-wrapper">' +
				'<h2 id="added">Added</h2><p data-origin="current">New paragraph.</p></div>',
		);

		const replacement = planBodyDiff('Use Node.js 22.\n', 'Use Node.js 24.\n');
		assert.isDefined(replacement);
		expect(
			renderBodyDiff(
				'<p class="article-copy" data-origin="current">Use <strong>Node.js 24</strong>.</p>',
				replacement,
			),
		).toContain(
			'<p class="article-copy" data-origin="current">Use <strong>Node.js ' +
				'<del class="starlight-diff-inline-removed" data-starlight-diff-toggle="inline-removed">22</del>' +
				'<ins class="starlight-diff-inline-added" data-starlight-diff-toggle="inline-added">24</ins></strong>.</p>',
		);
	});

	it('preserves ordered-list item attributes and records their original values', () => {
		const before = '4. Remove this\n5. Keep this\n6. Keep this too\n';
		const after = '4. Keep this\n5. Keep this too\n';
		const diff = planBodyDiff(before, after);
		assert.isDefined(diff);
		if (diff === 'new-page') throw new Error('Expected an ordered-list body diff');
		expect(diff).toHaveProperty('edited');
		expect(diff.edited).toContainEqual([0, expect.objectContaining({ kind: 'list' })]);
		const html = renderBodyDiff(
			'<ol start="4" data-origin="current"><li class="current-item" data-origin="item">Keep this</li><li>Keep this too</li></ol>',
			diff,
		);
		expect(html).toContain(
			'<ol start="4" data-origin="current"><li class="starlight-diff-removed" data-starlight-diff-toggle="removed-item">Remove this</li>',
		);
		expect(html).toContain(
			'<li class="current-item" data-origin="item" data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="4">Keep this</li>',
		);
		expect(html).toContain(
			'<li data-starlight-diff-original-value="" data-starlight-diff-original-value-present="false" data-starlight-diff-toggle="list-item" value="5">Keep this too</li>',
		);
	});
});
