import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D2, type CompileResponse } from '@d2lang/d2';
import { chromium, type Page } from 'playwright';
import { renderPine, scope } from './pine.mts';

const d2 = new D2();
const browser = await chromium.launch();
const options = { layout: 'dagre' } as const;
const css = readFileSync(new URL('./pine.css', import.meta.url), 'utf8');

async function render(figure: CompileResponse) {
	return d2.render(figure.diagram, figure.renderOptions);
}

async function verifyReplacementPair(page: Page) {
	const graphs = [
		{ name: 'old', shape: 'rectangle', wire: 'a -> db', colour: '#b22222' },
		{ name: 'new', shape: 'cylinder', wire: 'a <-> db', colour: '#006400' },
	];
	const svgs: string[] = [];
	for (const graph of graphs) {
		const source = `a: 認証\ndb: データ {shape: ${graph.shape}}\nc: 保存先\n${graph.wire}\ndb -> c\n`;
		const compiled = await d2.compile(source, { ...options, salt: `coverage-${graph.name}` });
		const db = compiled.diagram.shapes.find((item) => item.id === 'db')!;
		const wire = compiled.diagram.connections.find(
			(item) => item.src === 'a' && item.dst === 'db',
		)!;
		const neighbour = compiled.diagram.connections.find(
			(item) => item.src === 'db' && item.dst === 'c',
		)!;
		assert.equal(db.type, graph.shape);
		assert.notEqual(neighbour.stroke, graph.colour);
		db.classes = ['tested-shape'];
		db.stroke = graph.colour;
		wire.classes = ['tested-wire'];
		wire.stroke = graph.colour;
		svgs.push(await render(compiled));
	}
	await page.setContent(
		svgs.map((svg, i) => `<section data-version="${i}">${svg}</section>`).join(''),
	);
	for (const [index, expected] of ['rgb(178, 34, 34)', 'rgb(0, 100, 0)'].entries()) {
		const figure = page.locator(`[data-version="${index}"]`);
		assert.equal(await figure.locator('.tested-shape').count(), 1);
		assert.equal(await figure.locator('.tested-wire').count(), 1);
		assert.equal(
			await figure
				.locator('.tested-shape .shape :is(rect,path)')
				.first()
				.evaluate((node) => getComputedStyle(node).stroke),
			expected,
		);
		const checked = await figure.locator('path.connection').evaluateAll((paths) =>
			paths.map((path) => ({
				marked: !!path.closest('.tested-wire'),
				stroke: getComputedStyle(path).stroke,
				arrows: ['marker-start', 'marker-end'].flatMap((side) => {
					const id = /^url\(#([^)]*)\)$/.exec(path.getAttribute(side) ?? '')?.[1];
					const head = id && document.getElementById(id)?.querySelector('polygon, path');
					return head ? [getComputedStyle(head).fill] : [];
				}),
			})),
		);
		const changed = checked.find((wire) => wire.marked)!;
		const neighbour = checked.find((wire) => !wire.marked)!;
		assert.equal(changed.stroke, expected);
		assert.deepEqual(changed.arrows, index === 0 ? [expected] : [expected, expected]);
		assert.equal(neighbour.arrows.length, 1);
		assert.notEqual(neighbour.arrows[0], expected);
	}
	console.log('FR-002/003: independent figures keep the old/new shapes and one/two arrowheads');
}

async function verifyMixedLabelChanges(page: Page) {
	const before = 'a: 認証\nb: 保存先\na -> b: 参照\n';
	const source =
		'a: 認可\nb: 保存先\na -> b: 更新\nc: 追加ノード {class: diff-added}\nb -> c: 追加エッジ {class: diff-added}\n';
	const [old, current] = await Promise.all([
		d2.compile(before, options),
		d2.compile(source, options),
	]);
	const targets = [
		{ kind: 'node', id: 'a' },
		{ kind: 'edge', src: 'a', dst: 'b' },
	] as const;
	const original = await render(current);
	const result = await renderPine(d2, {
		old,
		current,
		source,
		options,
		targets: [...targets],
		embedding: 'inline',
	});
	assert.equal(result.mode, 'pine');
	if (result.mode !== 'pine') throw Error('Expected pine');
	await page.setContent(`<style>${css}</style>${result.svg}`);
	assert.equal(await page.locator(`.${scope}`).count(), 2);
	assert.equal(await page.locator('.diff-added').count(), 2);
	assert.equal(await page.locator(`.diff-added.${scope}, .diff-added .md-native`).count(), 0);
	assert.match(result.svg, /追加ノード/);
	assert.match(result.svg, /追加エッジ/);
	assert.equal(await render(current), original);
	const unchanged = await renderPine(d2, {
		old: current,
		current,
		source,
		options,
		targets: [...targets],
		embedding: 'inline',
	});
	assert.deepEqual(unchanged, { mode: 'unchanged', svg: original });
	console.log(
		'FR-001/004: unchanged normal SVG, and whole-element marks stay separate from label marks',
	);
}

try {
	const page = await browser.newPage();
	await verifyReplacementPair(page);
	await verifyMixedLabelChanges(page);
	await assert.rejects(d2.compile('a: {', options));
	const healthy = await d2.compile('a: 現行\n', options);
	assert.match(await render(healthy), /現行/);
	console.log('FR-006: a normal figure can still be rendered after an invalid old source');
} finally {
	await browser.close();
	await d2.dispose();
}
