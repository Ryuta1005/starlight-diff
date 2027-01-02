import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const output = resolve(process.env.POC_OUTPUT_DIR || '/tmp/starlight-sequence-output');
const results = JSON.parse(readFileSync(join(output, 'results.json'), 'utf8'));
const browser = await chromium.launch({ headless: true });
const checks = [];
try {
	const page = await browser.newPage({
		viewport: { width: 1280, height: 900 },
	});
	for (const result of results.filter((value) => value.name !== 'legacy-sequence')) {
		await page.goto(pathToFileURL(join(output, `${result.name}.html`)).href);
		const observed = await page.evaluate(() => {
			const colors = {
				added: 'rgb(21, 128, 61)',
				deleted: 'rgb(185, 28, 28)',
				label: 'rgb(180, 83, 9)',
			};
			const marked = [...document.querySelectorAll('.poc-added,.poc-deleted,.poc-label')].map(
				(group) => {
					const kind = Object.keys(colors).find((value) =>
						group.classList.contains(`poc-${value}`),
					);
					const elements = [...group.querySelectorAll('path,rect,polygon')];
					return {
						kind,
						colored: elements.some(
							(element) =>
								getComputedStyle(element).stroke === colors[kind] ||
								getComputedStyle(element).fill === colors[kind],
						),
						marker: [...group.querySelectorAll('marker polygon')].map(
							(element) => getComputedStyle(element).fill,
						),
					};
				},
			);
			const unexpected = [...document.querySelectorAll('path.connection')].filter(
				(path) =>
					!path.closest('.poc-added,.poc-deleted,.poc-label') &&
					Object.values(colors).includes(getComputedStyle(path).stroke),
			).length;
			const lifelines = [...document.querySelectorAll('path.connection')].filter(
				(path) => getComputedStyle(path).strokeDasharray !== 'none',
			).length;
			return {
				marked,
				unexpected,
				lifelines,
				svgs: document.querySelectorAll('section > svg').length,
			};
		});
		assert.equal(observed.svgs, 2);
		assert(
			observed.marked.every((value) => value.colored),
			'actual colored SVG shapes/paths',
		);
		assert.equal(observed.unexpected, 0, 'no coloring leak to unchanged messages or lifelines');
		assert(observed.lifelines >= 4, 'both versions retain lifelines');
		assert(
			observed.marked.every((value) =>
				value.marker.every(
					(color) =>
						color ===
						{
							added: 'rgb(21, 128, 61)',
							deleted: 'rgb(185, 28, 28)',
							label: 'rgb(180, 83, 9)',
						}[value.kind],
				),
			),
			'arrow marker fill matches only its changed connection',
		);
		checks.push({ name: result.name, ...observed });
	}
	await page.goto(pathToFileURL(join(output, 'message-label.html')).href);
	await page.screenshot({
		path: join(output, 'message-label.png'),
		fullPage: true,
	});
	writeFileSync(join(output, 'browser-results.json'), JSON.stringify(checks, null, 2));
	console.log(
		JSON.stringify({ browser: browser.version(), cases: checks.length, checks }, null, 2),
	);
} finally {
	await browser.close();
}
