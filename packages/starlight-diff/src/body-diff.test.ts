import { assert, describe, expect, it } from 'vitest';
import { planBodyDiff, renderBodyDiff } from './body-diff.js';

describe('body differences', () => {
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
