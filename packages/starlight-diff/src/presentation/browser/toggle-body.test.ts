import { JSDOM } from 'jsdom';
import { afterEach, assert, beforeEach, describe, expect, it } from 'vitest';
import { releaseBodyDiff, setBodyDiffVisibility } from './toggle-body.js';

let window: JSDOM['window'];
let body: HTMLElement;

beforeEach(() => {
	window = new JSDOM().window;
	body = window.document.body;
});

afterEach(() => window.close());

describe('body diff visibility', () => {
	it('unwraps additions and removes historical content without losing the original nodes', () => {
		body.innerHTML =
			'<div data-starlight-diff-toggle="removed-block"><p>Old overview</p></div>' +
			'<div data-starlight-diff-toggle="added-wrapper"><p id="overview">New overview</p></div>' +
			'<p>Node <del data-starlight-diff-toggle="inline-removed">22</del>' +
			'<ins data-starlight-diff-toggle="inline-added">24</ins></p>';
		const diffHtml = body.innerHTML;
		const overview = body.querySelector('#overview');
		const historicalVersion = body.querySelector('del');

		setBodyDiffVisibility(body, false);
		setBodyDiffVisibility(body, false);
		expect(body.dataset.starlightDiff).toBe('off');
		expect(body.textContent).toBe('New overviewNode 24');
		expect(Array.from(body.children, (node) => node.tagName)).toEqual(['P', 'P']);
		expect(body.querySelector('[data-starlight-diff-toggle]')).toBeNull();
		expect(body.querySelector('#overview')).toBe(overview);

		setBodyDiffVisibility(body, true);
		setBodyDiffVisibility(body, true);
		expect(body.dataset.starlightDiff).toBe('on');
		expect(body.innerHTML).toBe(diffHtml);
		expect(body.querySelector('del')).toBe(historicalVersion);
		expect(body.querySelector('#overview')).toBe(overview);
	});

	it('restores explicit and implicit ordered-list numbering and preserves unrelated classes', () => {
		body.innerHTML =
			'<ol start="4"><li data-starlight-diff-toggle="removed-item">Old</li>' +
			'<li id="kept" value="4" data-starlight-diff-toggle="list-item"' +
			' data-starlight-diff-original-value-present="false">Kept</li>' +
			'<li id="explicit" value="9" class="current starlight-diff-added"' +
			' data-starlight-diff-toggle="added-item" data-starlight-diff-original-value="9"' +
			' data-starlight-diff-original-value-present="true">Explicit</li></ol>' +
			'<ul><li class="starlight-diff-added" data-starlight-diff-toggle="added-item">New</li></ul>';
		setBodyDiffVisibility(body, false);
		expect(Array.from(body.querySelectorAll('li'), (item) => item.textContent)).toEqual([
			'Kept',
			'Explicit',
			'New',
		]);
		expect(Array.from(body.querySelectorAll('li'), (item) => item.getAttribute('value'))).toEqual([
			null,
			'9',
			null,
		]);
		expect(Array.from(body.querySelectorAll('li'), (item) => item.getAttribute('class'))).toEqual([
			null,
			'current',
			null,
		]);

		setBodyDiffVisibility(body, true);
		expect(Array.from(body.querySelectorAll('li'), (item) => item.textContent)).toEqual([
			'Old',
			'Kept',
			'Explicit',
			'New',
		]);
		expect(Array.from(body.querySelectorAll('li'), (item) => item.getAttribute('value'))).toEqual([
			null,
			'4',
			'9',
			null,
		]);
		expect(Array.from(body.querySelectorAll('li'), (item) => item.getAttribute('class'))).toEqual([
			null,
			null,
			'current starlight-diff-added',
			'starlight-diff-added',
		]);
	});

	it('keeps an explicit list item value when older markup has no original-value metadata', () => {
		body.innerHTML =
			'<ol><li value="8" class="starlight-diff-added" data-starlight-diff-toggle="added-item">New</li></ol>';

		setBodyDiffVisibility(body, false);

		expect(body.querySelector('li')?.getAttribute('value')).toBe('8');
		expect(body.querySelector('li')?.getAttribute('class')).toBeNull();
	});

	it('removes a list-start note when hidden and restores the same node when shown again', () => {
		body.innerHTML =
			'<span class="starlight-diff-list-start-change" data-starlight-diff-toggle="list-start-change">' +
			'<del>1 →</del><ins>4</ins></span><ol start="4"><li>Kept</li></ol>';
		const note = body.querySelector('.starlight-diff-list-start-change');

		setBodyDiffVisibility(body, false);
		expect(body.querySelector('.starlight-diff-list-start-change')).toBeNull();
		expect(body.querySelector('ol')?.getAttribute('start')).toBe('4');

		setBodyDiffVisibility(body, true);
		expect(body.querySelector('.starlight-diff-list-start-change')).toBe(note);
		expect(note?.textContent).toBe('1 →4');
		expect(note?.nextElementSibling?.tagName).toBe('OL');

		setBodyDiffVisibility(body, false);
		expect(body.querySelector('.starlight-diff-list-start-change')).toBeNull();
	});

	it('leaves content that another script removed or moved while the diff was hidden', () => {
		body.innerHTML =
			'<section id="old"><p data-starlight-diff-toggle="removed-block">Old</p></section>' +
			'<section id="new"><div data-starlight-diff-toggle="added-wrapper"><p>New</p></div></section>' +
			'<section><div data-starlight-diff-toggle="added-wrapper"><p id="moved">Move me</p></div></section>' +
			'<footer></footer>';
		const moved = body.querySelector('#moved');
		const footer = body.querySelector('footer');
		const oldSection = body.querySelector('#old');
		const newSection = body.querySelector('#new');
		assert.isNotNull(moved);
		assert.isNotNull(footer);
		assert.isNotNull(oldSection);
		assert.isNotNull(newSection);

		setBodyDiffVisibility(body, false);
		oldSection.replaceChildren();
		newSection.replaceChildren();
		footer.append(moved);
		setBodyDiffVisibility(body, true);

		expect(body.textContent).toBe('Move me');
		expect(body.querySelector('footer > #moved')).toBe(moved);
		expect(body.querySelectorAll('[data-starlight-diff-toggle="added-wrapper"]')).toHaveLength(1);
	});

	it('reads a replacement body after a previous snapshot has been released', () => {
		body.innerHTML = '<p data-starlight-diff-toggle="removed-block">Old first page</p>';
		setBodyDiffVisibility(body, false);
		releaseBodyDiff(body);
		body.innerHTML = '<p data-starlight-diff-toggle="removed-block">Old replacement page</p>';

		setBodyDiffVisibility(body, false);
		expect(body.querySelectorAll('p')).toHaveLength(0);
		setBodyDiffVisibility(body, true);
		expect(body.textContent).toBe('Old replacement page');
	});
});
