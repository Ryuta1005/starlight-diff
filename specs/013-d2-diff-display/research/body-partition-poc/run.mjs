import './loadProduct.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { markdownToMdast, markdownToHast, htmlToHast } from 'satteri';
import { toHtml } from 'hast-util-to-html';
import { JSDOM } from 'jsdom';
import { partitionChanges } from './partition.mjs';

const base = resolve(import.meta.dirname, '../../../../');
const { Document, ChangeType, LineRange } = await import(
	join(base, 'packages/starlight-diff/src/domain/document/api/index.ts')
);
const { renderBodyDiff } = await import(
	join(base, 'packages/starlight-diff/src/features/bodyDiff/internal/application/renderBodyDiff.ts')
);
const { changedBlocks, completeAdditions } = await import(
	join(base, 'packages/starlight-diff/src/features/bodyDiff/internal/domain/findChangedBlocks.ts')
);
const { parseRanges } = await import(
	join(
		base,
		'packages/starlight-diff/src/features/comparison/internal/infrastructure/git/parsePatch.ts',
	)
);
function range(start, end) {
	const result = LineRange.create(start, end);
	assert(result);
	return result;
}
function located(node) {
	assert(node.position);
	return LineRange.fromClosed(node.position.start.line, node.position.end.line);
}
function key(value) {
	return `${value.start}:${value.end}`;
}

// Infrastructure: use the actual AST, extract handles/positions, retain AST only at this boundary.
function describe(source) {
	const ast = markdownToMdast(source, { position: true });
	const blocks = ast.children
		.filter((node) => node.position)
		.map((node, index) => ({ id: `block-${index}`, range: located(node) }));
	const fences = [];
	function walk(node, owner) {
		if (node.type === 'code' && node.lang === 'd2')
			fences.push({ id: `fence-${fences.length}`, owner, range: located(node) });
		for (const child of node.children ?? []) walk(child, owner);
	}
	ast.children.forEach((node, index) => walk(node, `block-${index}`));
	return { blocks, fences };
}
function changes(before, after, workdir) {
	const oldPath = join(workdir, 'before.md');
	const newPath = join(workdir, 'after.md');
	writeFileSync(oldPath, before);
	writeFileSync(newPath, after);
	const result = spawnSync('git', ['diff', '--no-index', '--histogram', '-U0', oldPath, newPath], {
		encoding: 'utf8',
	});
	assert([0, 1].includes(result.status), result.stderr);
	return parseRanges(result.stdout).map((hunk) => ({
		before: range(
			hunk.oldCount ? hunk.oldStart - 1 : hunk.oldStart,
			hunk.oldCount ? hunk.oldStart - 1 + hunk.oldCount : hunk.oldStart,
		),
		after: range(
			hunk.newCount ? hunk.newStart - 1 : hunk.newStart,
			hunk.newCount ? hunk.newStart - 1 + hunk.newCount : hunk.newStart,
		),
	}));
}
function svg(label, id) {
	return {
		type: 'element',
		tagName: 'svg',
		properties: { dataPocDiagram: id, role: 'img' },
		children: [
			{
				type: 'element',
				tagName: 'text',
				properties: {},
				children: [{ type: 'text', value: label }],
			},
		],
	};
}
function normalHtml(source, descriptors) {
	const tree = markdownToHast(source, { position: true });
	function visit(parent) {
		parent.children = parent.children.map((node) => {
			if (node.type !== 'element') return node;
			if (node.position)
				node.properties.dataSlLines = `${node.position.start.line}-${node.position.end.line}`;
			const fence =
				node.tagName === 'pre' &&
				node.position &&
				descriptors.fences.find((item) => key(item.range) === key(located(node)));
			if (fence)
				return {
					...svg('current diagram', fence.id),
					properties: {
						dataSlLines: `${node.position.start.line}-${node.position.end.line}`,
						dataPocDiagram: fence.id,
					},
				};
			visit(node);
			return node;
		});
	}
	visit(tree);
	return toHtml(tree);
}
function maskOldTree(tree, fences) {
	const excluded = new Map(fences.map((fence) => [key(fence.range), fence.id]));
	function visit(parent) {
		parent.children = parent.children.map((node) => {
			if (node.type !== 'element') return node;
			const id = node.tagName === 'pre' && node.position && excluded.get(key(located(node)));
			if (id)
				return {
					type: 'element',
					tagName: 'span',
					properties: {},
					children: [{ type: 'text', value: `\uFFF0${id}\uFFF1` }],
				};
			visit(node);
			return node;
		});
	}
	visit(tree);
}
function finishOldDiagrams(html, success) {
	const tree = htmlToHast(html, { fragment: true });
	function visit(parent, old = false) {
		const isOld = old || parent.properties?.className?.includes('starlight-diff-removed');
		parent.children = parent.children.flatMap((node) => {
			if (node.type !== 'element') return [node];
			const token =
				node.tagName === 'span' &&
				node.children.length === 1 &&
				node.children[0].type === 'text' &&
				/^\uFFF0(fence-\d+)\uFFF1$/.exec(node.children[0].value);
			if (token) return success ? [svg('old diagram', token[1])] : [];
			visit(node, isOld);
			const emptyShell =
				isOld &&
				['li', 'ol', 'ul', 'blockquote', 'p', 'span'].includes(node.tagName) &&
				!node.children.some(
					(child) => child.type === 'element' || (child.type === 'text' && child.value.trim()),
				);
			return emptyShell ? [] : [node];
		});
	}
	visit(tree);
	return toHtml(tree);
}
function plain(node) {
	return node.textContent.replace(/\s+/g, ' ').trim();
}
const fence = (indent, value) =>
	[`${indent}\`\`\`d2`, `${indent}${value}`, `${indent}\`\`\``].join('\n');
const cases = [
	{
		name: 'list-prose-and-diagram',
		before: `4. Old start\n\n${fence('   ', 'a -> b: old')}\n\n   Old tail\n\n   \`\`\`text\n   keep-code\n   \`\`\`\n\n5. Keep\n`,
		after: `4. New start\n\n${fence('   ', 'a -> b: new')}\n\n   New tail\n\n   \`\`\`text\n   keep-code\n   \`\`\`\n\n5. Keep\n`,
		old: ['Old start', 'Old tail'],
		oldCode: 'keep-code',
		current: ['New start', 'New tail', 'Keep'],
		container: 'ol[start="4"] > li',
		oldContainer: '.starlight-diff-removed ol[start="4"] > li',
	},
	{
		name: 'parent-add',
		before: 'Before\n\nAfter\n',
		after: `Before\n\n- Added start\n\n${fence('  ', 'a -> b')}\n\n  Added tail\n\nAfter\n`,
		old: [],
		current: ['Added start', 'Added tail'],
		container: 'ul > li',
	},
	{
		name: 'parent-delete',
		before: `Before\n\n- Deleted start\n\n${fence('  ', 'a -> b')}\n\n  Deleted tail\n\nAfter\n`,
		after: 'Before\n\nAfter\n',
		old: ['Deleted start', 'Deleted tail'],
		current: ['Before', 'After'],
		oldContainer: '.starlight-diff-removed ul > li',
	},
	{
		name: 'parent-replace',
		before: `> Old quote\n>\n${fence('> ', 'a -> b: old')}\n>\n> Old tail\n`,
		after: `- New item\n\n${fence('  ', 'a -> b: new')}\n\n  New tail\n`,
		old: ['Old quote', 'Old tail'],
		current: ['New item', 'New tail'],
		oldContainer: '.starlight-diff-removed blockquote',
		container: 'ul > li',
	},
	{
		name: 'nested-parent',
		before: `1. Outer\n\n   > Old quote\n   >\n${fence('   > ', 'a -> b: old')}\n   >\n   > Old ending\n\n2. Keep\n`,
		after: `1. Outer\n\n   > New quote\n   >\n${fence('   > ', 'a -> b: new')}\n   >\n   > New ending\n\n2. Keep\n`,
		old: ['Old quote', 'Old ending'],
		current: ['New quote', 'New ending', 'Keep'],
		container: 'ol > li > blockquote',
		oldContainer: '.starlight-diff-removed ol > li > blockquote',
	},
	{
		name: 'diagram-only-parent-delete',
		before: `- \`\`\`d2\n  a -> b\n  \`\`\`\n\nAfter\n`,
		after: 'After\n',
		old: [],
		current: ['After'],
		oldDiagramContainer: '.starlight-diff-removed ul > li > svg',
	},
	{
		name: 'diagram-only-edit',
		before: `- Keep prose\n\n${fence('  ', 'a -> b: old')}\n\n  Keep tail\n`,
		after: `- Keep prose\n\n${fence('  ', 'a -> b: new')}\n\n  Keep tail\n`,
		old: [],
		current: ['Keep prose', 'Keep tail'],
		container: 'ul > li',
		onlyDiagram: true,
	},
];
const workdir = mkdtempSync(join(tmpdir(), 'body-partition-'));
const results = [];
for (const item of cases) {
	const before = describe(item.before);
	const after = describe(item.after);
	const hunks = changes(item.before, item.after, workdir);
	const plan = partitionChanges(before, after, hunks, range);
	const html = normalHtml(item.after, after);
	const document = (ranges) =>
		new Document('docs/poc.md', [
			{ type: ChangeType.Modified, before: item.before, after: item.after, ranges },
		]);
	globalThis.__bodyPartitionPoc = undefined;
	const baseline = renderBodyDiff(html, document(hunks));
	const baselineOldCode = JSDOM.fragment(baseline).querySelector(
		'.starlight-diff-removed pre code',
	)?.textContent;
	const renderRanges = [...plan.body, ...plan.placement].sort(
		(a, b) => a.before.start - b.before.start,
	);
	globalThis.__bodyPartitionPoc = (tree) => maskOldTree(tree, plan.oldFences);
	const projected = renderRanges.length ? renderBodyDiff(html, document(renderRanges)) : html;
	for (const success of item.onlyDiagram ? [false] : [true, false]) {
		const result = finishOldDiagrams(projected, success);
		const fragment = JSDOM.fragment(result);
		const old = fragment.querySelector('.starlight-diff-removed');
		for (const text of item.old)
			assert(old && plain(old).includes(text), `${item.name}: missing old ${text}`);
		for (const text of item.current)
			assert(plain(fragment).includes(text), `${item.name}: missing current ${text}`);
		assert(
			![...fragment.querySelectorAll('.starlight-diff-removed pre code')].some((node) =>
				node.textContent.includes('a -> b'),
			),
			`${item.name}: old D2 code leaked`,
		);
		if (item.oldCode)
			assert(
				[...fragment.querySelectorAll('.starlight-diff-removed pre code')].some(
					(node) => node.textContent.trim() === item.oldCode,
				),
				'Unowned code was removed',
			);
		assert.equal(
			fragment.querySelectorAll('svg[data-poc-diagram]').length,
			after.fences.length +
				((success && item.old.length) || (success && item.oldDiagramContainer)
					? before.fences.length
					: 0),
			`${item.name} success=${success}: ${result}`,
		);
		if (item.container)
			assert(fragment.querySelector(item.container), `${item.name}: current parent structure lost`);
		if (item.oldContainer)
			assert(fragment.querySelector(item.oldContainer), `${item.name}: old parent structure lost`);
		if (success && item.oldDiagramContainer)
			assert(
				fragment.querySelector(item.oldDiagramContainer),
				`${item.name}: diagram escaped its old parent`,
			);
		if (!success && item.oldDiagramContainer)
			assert.equal(
				fragment.querySelector('.starlight-diff-removed li'),
				null,
				`${item.name}: empty diagram-only shell leaked`,
			);
		const current = [...fragment.children].filter(
			(node) => !node.classList.contains('starlight-diff-removed'),
		);
		for (const node of current) {
			node.classList.remove('starlight-diff-added');
			if (!node.className) node.removeAttribute('class');
		}
		assert.deepEqual(
			current.map((node) => node.outerHTML),
			[...JSDOM.fragment(html).children].map((node) => node.outerHTML),
			`${item.name}: current slot changed`,
		);
		writeFileSync(join(workdir, `${item.name}-${success ? 'success' : 'failure'}.html`), result);
		results.push({
			case: item.name,
			diagramSuccess: success,
			hunks: hunks.length,
			bodyGroups: changedBlocks(before.blocks, after.blocks, plan.body).length,
			additions: completeAdditions(after.blocks, plan.body).length,
			bodyRanges: plan.body.length,
			placementRanges: plan.placement.length,
			baselineOldCode: Boolean(baselineOldCode),
			oldProseKept: item.old.length,
			currentDiagrams: after.fences.length,
		});
	}
}
globalThis.__bodyPartitionPoc = undefined;
console.log(
	JSON.stringify({ node: process.version, cases: results.length, workdir, results }, null, 2),
);
