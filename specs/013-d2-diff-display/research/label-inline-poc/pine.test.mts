import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D2, type CompileOptions, type Diagram } from '@d2lang/d2';
import { D2 as Legacy } from 'd2-legacy';
import { chromium } from 'playwright';
import { renderPine, scope } from './pine.mts';

const css = readFileSync(new URL('./pine.css', import.meta.url), 'utf8');
const node = { kind: 'node', id: 'a' } as const;
const edge = { kind: 'edge', src: 'a', dst: 'b' } as const;
const layout: CompileOptions = { layout: 'dagre' };

function source(n: string | null, e: string | null) {
	const label = (value: string | null) => (value === null ? '' : `: ${JSON.stringify(value)}`);
	return `direction: right\na${n === null ? ':' : label(n)} {class: original}\nb: 保存先\na -> b${label(e)}\n`;
}

const cases = [
	{
		name: '追加',
		before: source('', null),
		after: source('認証', '要求'),
		minus: ['', ''],
		plus: ['認証', '要求'],
	},
	{
		name: '削除',
		before: source('認証', '要求'),
		after: source('', null),
		minus: ['認証', '要求'],
		plus: ['', ''],
	},
	{
		name: '置き換え',
		before: source('利用者を認証する', 'APIで読取する'),
		after: source('利用者を認可する', 'APIで書込する'),
		minus: ['証', '読取'],
		plus: ['可', '書込'],
	},
	{
		name: 'ノード指定を外す',
		before: source('認証', '要求'),
		after: source(null, '要求'),
		minus: ['認証'],
		plus: ['a'],
	},
	{
		name: '記号と書記素',
		before: source('A | <tag> & * _ ~ ` [x](y) # { } \\ " e\u0301', '値 < > &amp; 😀 *'),
		after: source('A | <tag> & * _ ~ ` [x](y) # { } \\ " e\u0300', '値 < > &amp; 😁 _'),
		minus: ['e\u0301', '😀*'],
		plus: ['e\u0300', '😁_'],
	},
];

async function imageCssCheck(page: import('playwright').Page, svg: string) {
	return page.evaluate(
		async ({ svg, css }) => {
			async function pixels(document: string) {
				const img = new Image();
				img.src = 'data:image/svg+xml,' + encodeURIComponent(document);
				await img.decode();
				const canvas = window.document.createElement('canvas');
				canvas.width = img.naturalWidth;
				canvas.height = img.naturalHeight;
				const context = canvas.getContext('2d')!;
				context.drawImage(img, 0, 0);
				const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
				let green = 0;
				for (let i = 0; i < data.length; i += 4) {
					if (data[i] === 221 && data[i + 1] === 244 && data[i + 2] === 221 && data[i + 3] === 255)
						green++;
				}
				return green;
			}
			const xml = new DOMParser().parseFromString(svg, 'image/svg+xml');
			const style = xml.createElementNS('http://www.w3.org/2000/svg', 'style');
			style.textContent = css;
			xml.documentElement.append(style);
			return [await pixels(svg), await pixels(new XMLSerializer().serializeToString(xml))];
		},
		{ svg, css },
	);
}

function dimensions(d: Diagram) {
	const a = d.shapes.find((n) => n.id === 'a')!;
	const e = d.connections[0];
	return { node: [a.width, a.height], edgeLabel: [e.labelWidth, e.labelHeight], route: e.route };
}

const browser = await chromium.launch({ headless: true });
try {
	const page = await browser.newPage();
	// 0.1.34 does not declare jsVersion. These tests check the shared methods at runtime.
	const engines = [
		new D2(),
		new Legacy() as unknown as Parameters<typeof renderPine>[0] & Pick<D2, 'dispose'>,
	];
	for (const d2 of engines) {
		try {
			const version = await d2.jsVersion();
			async function input(
				before: string,
				after: string,
				embedding: 'inline' | 'img' = 'inline',
				overrides: CompileOptions = {},
			) {
				const options = { ...layout, ...overrides, salt: 'current-and-pine' };
				const [old, current] = await Promise.all([
					d2.compile(before, { ...layout, salt: 'old' }),
					d2.compile(after, options),
				]);
				return { old, current, source: after, options, targets: [node, edge], embedding };
			}

			for (const fixture of cases) {
				const args = await input(fixture.before, fixture.after);
				const result = await renderPine(d2, args);
				assert.equal(result.mode, 'pine', `${version} ${fixture.name}`);
				if (result.mode !== 'pine') throw Error('Expected pine');
				const expected = await d2.render(args.current.diagram, args.current.renderOptions);
				await page.setContent(`<style>${css}</style><div id="diff">${result.svg}</div>`);
				const observed = await page.locator(`#diff .${scope}`).evaluateAll((groups) =>
					groups.map((group) => {
						const text = (selector: string) =>
							[...group.querySelectorAll(selector)].map((e) => e.textContent).join('');
						const fills = (selector: string) => [
							...new Set(
								[...group.querySelectorAll(selector)].map((e) => getComputedStyle(e).fill),
							),
						];
						return {
							minus: text('.text-italic'),
							plus: text('.text-mono'),
							all: text('.md-text').replaceAll('\u00a0', ' '),
							minusColors: fills('.text-italic, .md-native rect:is(.fill-N1,.fill-N2)'),
							plusColors: fills('.text-mono'),
							backgrounds: fills('.md-native rect.fill-N6'),
						};
					}),
				);
				assert.deepEqual(
					observed.map((x) => x.minus),
					fixture.minus,
				);
				assert.deepEqual(
					observed.map((x) => x.plus),
					fixture.plus,
				);
				for (const label of observed) {
					assert.deepEqual(label.minusColors, label.minus ? ['rgb(178, 34, 34)'] : []);
					assert.deepEqual(label.plusColors, label.plus ? ['rgb(0, 100, 0)'] : []);
					assert.deepEqual(label.backgrounds, label.plus ? ['rgb(221, 244, 221)'] : []);
				}
				assert.ok(result.diagram.shapes.find((n) => n.id === 'a')!.classes?.includes('original'));
				assert.ok(!expected.includes(scope));
				if (fixture.name === '記号と書記素') {
					assert.equal(observed[0].all, 'A | <tag> & * _ ~ ` [x](y) # { } \\ " e\u0301e\u0300');
					assert.equal(observed[1].all, '値 < > &amp; 😀😁 *_');
					assert.equal(await page.locator(`#diff .${scope} a, #diff tag`).count(), 0);
				}
				if (['追加', '削除', '置き換え'].includes(fixture.name)) {
					const orig = dimensions(args.current.diagram),
						diff = dimensions(result.diagram);
					console.log(
						JSON.stringify({
							version,
							name: fixture.name,
							node: [orig.node, diff.node],
							edgeLabel: [orig.edgeLabel, diff.edgeLabel],
							routeMoved: JSON.stringify(orig.route) !== JSON.stringify(diff.route),
						}),
					);
				}
				if (fixture.name === '置き換え') {
					const [pageOnly, embedded] = await imageCssCheck(page, result.svg);
					assert.equal(pageOnly, 0);
					assert.ok(embedded > 0);
					console.log(
						version,
						`img green background pixels: page CSS ${pageOnly}, embedded CSS ${embedded}`,
					);
				}
			}

			const inputs = await Promise.all([
				input(source('旧', null), source('新', '要求'), 'img'),
				input(source('旧', '要求'), source('新  名', '要求')),
				input(source('旧', null), source('新', '要求\n次行')),
				input(source('旧', '要求'), source('新', '修正') + 'a.shape: cylinder\n'),
				input(source('旧', '要求'), source('新', '修正') + 'a -> b\n'),
				input(
					source('旧', '要求'),
					source('新', '修正') + 'a.label: |md\n**新**\n|\na.shape: rectangle\n',
				),
				input(source('旧', '要求'), source('新', '修正'), 'inline', { darkThemeID: 200 }),
				input(source('旧', '要求'), source('新', '修正') + 'b.class: sld-pine-label\n'),
			]);
			for (const [i, args] of inputs.entries()) {
				const result = await renderPine(d2, args);
				assert.equal(result.mode, 'bamboo', `${version} fallback ${i}`);
				if (result.mode !== 'bamboo') throw Error('Expected bamboo');
				assert.equal(
					result.reason,
					['embedding', 'label', 'label', 'label', 'label', 'label', 'render-options', 'diagram'][
						i
					],
				);
				assert.ok(result.svgs.every((svg) => svg.includes('<svg')));
				if (result.reason !== 'diagram')
					assert.ok(result.svgs.every((svg) => !svg.includes(scope)));
			}
			console.log(version, 'SVG and fallback assertions passed');
		} finally {
			await d2.dispose();
		}
	}
} finally {
	await browser.close();
}
