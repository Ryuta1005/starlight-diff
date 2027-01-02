import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { D2 } from '@d2lang/d2';

const output = resolve(process.env.POC_OUTPUT_DIR || '/tmp/starlight-sequence-output');
mkdirSync(output, { recursive: true });
const options = { layout: 'dagre', themeID: 0, pad: 20 };
const diagram = (lines) => ['layout: sequence', 'a: Alice', 'b: Bob', ...lines, ''].join('\n');
const base = diagram(['a -> b: First', 'a -> b: Second', 'b -> a: Reply']);
const cases = [
	{
		name: 'participant-add',
		old: base,
		current: base.replace('b: Bob\n', 'b: Bob\nc: Carol\n'),
		expected: [1, 0, 0],
	},
	{
		name: 'participant-delete',
		old: `${base.replace('b: Bob\n', 'b: Bob\nc: Carol\n')}b -> c: Notify\n`,
		current: base,
		expected: [0, 2, 0],
	},
	{
		name: 'message-insert-first',
		old: base,
		current: base.replace('a -> b: First', 'a -> b: Inserted\na -> b: First'),
		expected: [1, 0, 0],
	},
	{
		name: 'message-delete-first',
		old: base,
		current: base.replace('a -> b: First\n', ''),
		expected: [0, 1, 0],
	},
	{
		name: 'message-label',
		old: base,
		current: base.replace('Second', 'Updated'),
		expected: [0, 0, 1],
	},
	{
		name: 'message-reorder',
		old: base,
		current: diagram(['a -> b: Second', 'a -> b: First', 'b -> a: Reply']),
		expected: [1, 1, 0],
	},
	{
		name: 'duplicate-label-insert',
		old: diagram(['a -> b: Same', 'a -> b: Same']),
		current: diagram(['a -> b: Same', 'a -> b: Same', 'a -> b: Same']),
		fallback: true,
	},
	{
		name: 'two-labels-ambiguous',
		old: base,
		current: base.replace('First', 'UpdatedFirst').replace('Second', 'UpdatedSecond'),
		fallback: true,
	},
	{ name: 'unchanged', old: base, current: base, expected: [0, 0, 0] },
];

const literal = (path) => {
	assert.equal(path?.length, 1, 'flat basic identifiers only');
	const value = path[0].unquoted_string?.value;
	assert.equal(value?.length, 1);
	assert.match(value[0].string, /^[a-z][a-z0-9_-]*$/);
	return value[0].string;
};
const sourceRange = (value) => {
	const matched = /^index,(\d+):(\d+):(\d+)-(\d+):(\d+):(\d+)$/.exec(value);
	assert(matched, 'official AST position format');
	const [, line, column, , endLine] = matched.map(Number);
	assert.equal(line, endLine, 'single-line declarations only');
	assert.equal(column, 0, 'top-level declarations only');
	return { start: line, end: line + 1 };
};

// A projection of the existing design contract; Diagram/Node/Edge are not implemented
// in the product yet. Keep renderer-only lifelines in the original official diagram.
function project(compiled) {
	const shapes = compiled.diagram.shapes;
	const connections = compiled.diagram.connections;
	assert(shapes.every((node) => node.sequenceRole === 'actor'));
	assert(connections.every((edge) => ['message', 'lifeline'].includes(edge.sequenceRole)));
	const actors = new Map(shapes.map((node) => [node.id, node]));
	assert.equal(actors.size, shapes.length, 'unique node IDs');
	const counts = new Map();
	const nodes = [];
	const edges = [];
	for (const entry of compiled.graph.ast.nodes) {
		const key = entry.map_key;
		assert(key, 'only direct declarations');
		const range = sourceRange(key.range);
		if (key.edges) {
			assert.equal(key.edges.length, 1, 'one direct message per line');
			const message = key.edges[0];
			assert.equal(message.src_arrow, '');
			assert.equal(message.dst_arrow, '>');
			const src = literal(message.src.path);
			const dst = literal(message.dst.path);
			const pair = `${src}->${dst}`;
			const occurrence = counts.get(pair) || 0;
			counts.set(pair, occurrence + 1);
			// The occurrence is only an editing selector within this version.
			const id = `(${src} -> ${dst})[${occurrence}]`;
			const candidates = connections.filter((edge) => edge.sourceID === id);
			assert.equal(candidates.length, 1, 'AST selector must resolve to one output message');
			const target = candidates[0];
			assert.equal(target.sequenceRole, 'message');
			assert.equal(target.src, src);
			assert.equal(target.dst, dst);
			assert(actors.has(src) && actors.has(dst), 'endpoints belong to the same diagram');
			edges.push({ id, src, dst, label: target.label, range, target });
		} else {
			const id = literal(key.key.path);
			if (id === 'layout') continue;
			assert(!key.value?.map, 'no nested shapes');
			const target = actors.get(id);
			assert(target, 'every declared participant must exist in official output');
			nodes.push({ id, label: target.label, type: target.type, range, target });
		}
	}
	assert.equal(nodes.length, shapes.length);
	assert.equal(
		edges.length,
		connections.filter((edge) => edge.sequenceRole === 'message').length,
		'never silently drop semantic messages',
	);
	const nodeIDs = new Set(nodes.map((node) => node.id));
	assert.equal(nodeIDs.size, nodes.length);
	assert(edges.every((edge) => nodeIDs.has(edge.src) && nodeIDs.has(edge.dst)));
	return {
		nodes,
		edges,
		lifelines: connections.filter((edge) => edge.sequenceRole === 'lifeline'),
	};
}

function linesAndChanges(old, current, name) {
	const before = join(output, `${name}-old.d2`);
	const after = join(output, `${name}-current.d2`);
	writeFileSync(before, old);
	writeFileSync(after, current);
	let patch = '';
	try {
		patch = execFileSync('git', ['diff', '--no-index', '--histogram', '-U0', '--', before, after], {
			encoding: 'utf8',
		});
	} catch (error) {
		assert.equal(error.status, 1);
		patch = error.stdout;
	}
	const changes = [...patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map(
		(match) => {
			const beforeCount = Number(match[2] ?? 1);
			const afterCount = Number(match[4] ?? 1);
			const beforeStart = Number(match[1]) - (beforeCount ? 1 : 0);
			const afterStart = Number(match[3]) - (afterCount ? 1 : 0);
			return {
				before: { start: beforeStart, end: beforeStart + beforeCount },
				after: { start: afterStart, end: afterStart + afterCount },
			};
		},
	);
	const unchanged = new Map();
	let previousBefore = 0;
	let previousAfter = 0;
	for (const change of [
		...changes,
		{
			before: { start: old.split('\n').length },
			after: { start: current.split('\n').length },
		},
	]) {
		while (previousBefore < change.before.start && previousAfter < change.after.start)
			unchanged.set(previousBefore++, previousAfter++);
		previousBefore = change.before.end;
		previousAfter = change.after.end;
	}
	return { changes, unchanged };
}
const contains = (range, value) => range.start <= value.range.start && value.range.end <= range.end;
const keyOf = (edge) => `${edge.src}->${edge.dst}`;
function compareMessages(old, current, mapping) {
	const pairs = [];
	const usedBefore = new Set();
	const usedAfter = new Set();
	// Identical repeated declarations cannot establish which occurrence survived.
	for (const version of [old, current]) {
		const signatures = version.map((edge) => JSON.stringify([keyOf(edge), edge.label]));
		if (new Set(signatures).size !== signatures.length && mapping.changes.length) return null;
	}
	for (const before of old) {
		const after = current.filter(
			(value) => value.range.start === mapping.unchanged.get(before.range.start),
		);
		if (after.length === 1 && keyOf(before) === keyOf(after[0])) {
			pairs.push([before, after[0]]);
			usedBefore.add(before);
			usedAfter.add(after[0]);
		}
	}
	for (const change of mapping.changes) {
		const before = old.filter((value) => !usedBefore.has(value) && contains(change.before, value));
		const after = current.filter((value) => !usedAfter.has(value) && contains(change.after, value));
		for (const pair of new Set([...before, ...after].map(keyOf))) {
			const b = before.filter((value) => keyOf(value) === pair);
			const a = after.filter((value) => keyOf(value) === pair);
			if (b.length && a.length) {
				if (b.length !== 1 || a.length !== 1) return null;
				pairs.push([b[0], a[0]]);
				usedBefore.add(b[0]);
				usedAfter.add(a[0]);
			}
		}
	}
	return {
		pairs,
		added: current.filter((value) => !usedAfter.has(value)),
		deleted: old.filter((value) => !usedBefore.has(value)),
		labels: pairs.filter(([before, after]) => before.label !== after.label),
	};
}
const mark = (element, kind) => {
	element.classes = [...(element.classes || []), `poc-${kind}`];
	element.stroke = { added: '#15803d', deleted: '#b91c1c', label: '#b45309' }[kind];
	element.strokeWidth = 4;
};
const results = [];
const d2 = new D2();
try {
	assert.equal(await d2.jsVersion(), '0.5.2');
	for (const fixture of cases) {
		const before = await d2.compile(fixture.old, options);
		const after = await d2.compile(fixture.current, options);
		const old = project(before);
		const current = project(after);
		const mapping = linesAndChanges(fixture.old, fixture.current, fixture.name);
		const messages = compareMessages(old.edges, current.edges, mapping);
		const addedNodes = current.nodes.filter(
			(node) => !old.nodes.some((previous) => previous.id === node.id),
		);
		const deletedNodes = old.nodes.filter(
			(node) => !current.nodes.some((next) => next.id === node.id),
		);
		if (fixture.fallback) assert.equal(messages, null);
		else {
			assert(messages);
			assert.deepEqual(
				[
					addedNodes.length + messages.added.length,
					deletedNodes.length + messages.deleted.length,
					messages.labels.length,
				],
				fixture.expected,
			);
			for (const node of addedNodes) mark(node.target, 'added');
			for (const node of deletedNodes) mark(node.target, 'deleted');
			for (const edge of messages.added) mark(edge.target, 'added');
			for (const edge of messages.deleted) mark(edge.target, 'deleted');
			messages.labels.forEach(([b, a]) => {
				mark(b.target, 'label');
				mark(a.target, 'label');
			});
		}
		const svgs = [];
		for (const [index, value] of [before, after].entries()) {
			const svg = await d2.render(value.diagram, {
				...value.renderOptions,
				salt: `${fixture.name}-${index}`,
				noXMLTag: true,
			});
			assert(svg.includes('<svg'));
			for (const kind of ['added', 'deleted', 'label']) {
				const marked = [...value.diagram.shapes, ...value.diagram.connections].filter((e) =>
					e.classes?.includes(`poc-${kind}`),
				);
				if (marked.length) assert(svg.includes(`poc-${kind}`));
			}
			assert(
				value.diagram.connections.filter((edge) => edge.sequenceRole === 'lifeline').length > 0,
				'original renderer keeps lifelines',
			);
			writeFileSync(join(output, `${fixture.name}-${index}.svg`), svg);
			svgs.push(svg);
		}
		writeFileSync(
			join(output, `${fixture.name}.html`),
			`<!doctype html><meta charset="utf-8"><title>${fixture.name}</title><style>body{font:16px sans-serif}main{display:flex;gap:30px}section{width:48%}svg{max-width:100%;height:auto}</style><h1>${fixture.name}</h1><main><section><h2>旧</h2>${svgs[0]}</section><section><h2>現</h2>${svgs[1]}</section></main>`,
		);
		results.push({
			name: fixture.name,
			mode: messages ? 'elements-two-diagrams' : 'whole-diagrams',
			nodes: [old.nodes.map((node) => node.id), current.nodes.map((node) => node.id)],
			messages: messages
				? {
						unchangedPairs: messages.pairs.map(([b, a]) => [b.label, b.id, a.id]),
						added: messages.added.map((e) => e.id),
						deleted: messages.deleted.map((e) => e.id),
						labels: messages.labels.map(([b, a]) => [b.label, a.label]),
					}
				: undefined,
			lifelines: [old.lifelines.length, current.lifelines.length],
		});
	}
	const legacy = await d2.compile(
		base.replace('layout: sequence', 'shape: sequence_diagram'),
		options,
	);
	assert.throws(() => project(legacy), 'legacy syntax has no verified sequenceRole classification');
	for (const side of ['old', 'current']) {
		const input = side === 'old' ? base : base.replace('Second', 'Updated');
		const compiled = await d2.compile(
			input.replace('layout: sequence', 'shape: sequence_diagram'),
			options,
		);
		writeFileSync(
			join(output, `legacy-${side}.svg`),
			await d2.render(compiled.diagram, {
				...compiled.renderOptions,
				salt: `legacy-${side}`,
			}),
		);
	}
	const nodeIDs = new Set(legacy.diagram.shapes.map((node) => node.id));
	results.push({
		name: 'legacy-sequence',
		mode: 'whole-diagrams',
		missingRoles: legacy.diagram.connections.every((edge) => !edge.sequenceRole),
		danglingRendererEndpoints: legacy.diagram.connections
			.filter((edge) => !nodeIDs.has(edge.dst))
			.map((edge) => edge.dst),
	});
	writeFileSync(join(output, 'results.json'), JSON.stringify(results, null, 2));
	console.log(
		JSON.stringify(
			{
				node: process.version,
				d2js: await d2.jsVersion(),
				cases: results.length,
				results,
				output,
			},
			null,
			2,
		),
	);
} finally {
	await d2.dispose();
}
