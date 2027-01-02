// 表示見本専用。変更判定・復元・製品への組み込みを実装するものではない。
// node specs/013-d2-diff-display/research/ui-samples/generate.mjs
// D2_MODULE に既存 PoC の D2.js の絶対パスも指定できる。
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const { D2 } = await import(
	process.env.D2_MODULE ? pathToFileURL(process.env.D2_MODULE).href : '@d2lang/d2'
);
const output = resolve(root, 'docs/public/diagram-diff-ui/index.html');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const props = read('node_modules/@astrojs/starlight/dist/style/props.css').replaceAll(
	':root',
	'.theme',
);
const bodyCss = read(
	'packages/starlight-diff/src/features/bodyDiff/internal/presentation/bodyDiff.css',
);
const esc = (text) =>
	text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const flow = 'direction: right\na: 認証\nb: API\na -> b: 要求\n';
const sequence =
	'layout: sequence\na: 利用者\nb: API\nc: 保存先\na -> b: 要求\nb -> c: 保存\nc -> b: 応答\n';
// 既存 PoC の a/b、cache/legacy、図形・矢印・主ラベルの例を再利用。
const cases = [
	{ id: 'whole-added', title: '図全体の追加', mode: 'added', after: flow },
	{ id: 'whole-deleted', title: '図全体の削除', mode: 'deleted', before: flow },
	{
		id: 'elements',
		title: '一枚の差分図：ノードとエッジの増減',
		mode: 'mixed',
		before: `${flow}legacy: 旧DB\nb -> legacy: 旧経路\n`,
		after: `${flow}cache: キャッシュ\nb -> cache: 保存\n`,
		merged: `${flow}cache: キャッシュ\nb -> cache: 保存\nlegacy: 旧DB\nb -> legacy: 旧経路\n`,
	},
	{
		id: 'shape',
		title: '二図：四角形から円柱',
		before: `${flow}b.shape: rectangle`,
		after: `${flow}b.shape: cylinder`,
		nodes: ['b'],
	},
	{
		id: 'arrow',
		title: '二図：矢印の種類',
		before: flow,
		after: flow.replace('a -> b', 'a <-> b'),
		edges: true,
	},
	{
		id: 'label-replace',
		title: '二図：ノードとエッジのラベル置き換え',
		before: flow,
		after: flow.replace('認証', '認可').replace('要求', '呼び出し'),
		labels: true,
	},
	{
		id: 'label-add',
		title: '二図：ラベルだけの追加',
		before: flow.replace(': 要求', ''),
		after: flow,
		edgeLabel: true,
	},
	{
		id: 'label-delete',
		title: '二図：ラベルだけの削除',
		before: flow,
		after: flow.replace(': 要求', ''),
		edgeLabel: true,
	},
	{
		id: 'combined',
		title: '二図：ラベル変更と別要素の増減',
		before: `${flow}legacy: 旧DB\nb -> legacy: 旧経路\n`,
		after: `${flow.replace('認証', '認可')}cache: キャッシュ\nb -> cache: 保存\n`,
		labels: true,
		elements: true,
	},
	{
		id: 'whole-compare',
		title: '図全体比較：コンテナ内の変更',
		mode: 'whole',
		before: 'direction: right\nservice: サービス {\na: 認証\nb: API\na -> b: 要求\n}',
		after: 'direction: right\nservice: サービス {\na: 認可\nb: API\na -> b: 呼び出し\n}',
	},
	{
		id: 'sequence',
		title: '基本シーケンス図：参加者とメッセージの変更',
		before: sequence,
		after: sequence
			.replace('c: 保存先\n', '')
			.replace('b -> c: 保存\n', '')
			.replace('c -> b: 応答\n', ''),
		nodes: ['c'],
		edgeEndpoints: ['c'],
		sequence: true,
	},
];
const d2 = new D2();
const mark = (element, kind, label = false) => {
	if (label) {
		element.color = kind === 'old' ? '#b91c1c' : '#15803d';
		return;
	}
	element.classes = [...(element.classes || []), `sample-${kind}${label ? '-label' : ''}`];
	element.stroke = kind === 'old' ? '#b91c1c' : '#15803d';
	element.strokeWidth = 3;
};
const svg = async (source, fixture, theme, role) => {
	const compiled = await d2.compile(source, {
		layout: 'dagre',
		themeID: theme === 'light' ? 0 : 200,
		pad: 16,
	});
	const { shapes, connections } = compiled.diagram;
	const kind = role === 'before' ? 'old' : 'new';
	if (role !== 'normal') {
		if (fixture.nodes)
			for (const node of shapes.filter((node) => fixture.nodes.includes(node.id))) mark(node, kind);
		if (fixture.edges) for (const edge of connections) mark(edge, kind);
		if (fixture.labels)
			for (const node of shapes.filter((node) => node.id === 'a')) mark(node, kind, true);
		if (fixture.labels || fixture.edgeLabel)
			for (const edge of connections.filter(
				(edge) => edge.src === 'a' && edge.dst === 'b' && edge.label,
			))
				mark(edge, kind, true);
		if (fixture.sequence) {
			for (const node of shapes.filter((node) => fixture.nodes.includes(node.id))) mark(node, kind);
			for (const edge of connections.filter((edge) => fixture.edgeEndpoints.includes(edge.src) || fixture.edgeEndpoints.includes(edge.dst))) mark(edge, kind);
		}
		if (fixture.mode === 'mixed' || fixture.elements) {
			for (const node of shapes)
				if (['legacy', 'cache'].includes(node.id)) mark(node, node.id === 'legacy' ? 'old' : 'new');
			for (const edge of connections)
				if (['legacy', 'cache'].includes(edge.dst))
					mark(edge, edge.dst === 'legacy' ? 'old' : 'new');
		}
	}
	const rendered = await d2.render(compiled.diagram, {
		...compiled.renderOptions,
		salt: `ui-${theme}-${fixture.id}-${role}`,
		noXMLTag: true,
	});
	return rendered.replace(/(\.[^{}]*\{font-family:[^;}]+)([;}])/g, '$1,sans-serif$2');
};
const figure = (graphic, caption = '', css = '') =>
	`<figure class="${css}">${caption ? `<figcaption>${caption}</figcaption>` : ''}<section class="diagram" aria-hidden="true" aria-label="${esc(caption || '図の表示見本')}（横スクロール可能）">${graphic}</section></figure>`;
const panes = [];
try {
	for (const theme of ['light', 'dark']) {
		const rows = [];
		for (const fixture of cases) {
			const normal = fixture.after ? await svg(fixture.after, fixture, theme, 'normal') : '';
			let on;
			if (fixture.mode === 'added')
				on = figure(await svg(fixture.after, fixture, theme, 'added'), '', 'starlight-diff-added');
			else if (fixture.mode === 'deleted')
				on = figure(
					await svg(fixture.before, fixture, theme, 'normal'),
					'',
					'starlight-diff-removed',
				);
			else if (fixture.mode === 'mixed')
				on = figure(await svg(fixture.merged, fixture, theme, 'mixed'));
			else {
				const before = await svg(fixture.before, fixture, theme, 'before');
				const after = await svg(fixture.after, fixture, theme, 'after');
				on =
					figure(before, '変更前', fixture.mode === 'whole' ? 'starlight-diff-removed' : '') +
					figure(after, '変更後', fixture.mode === 'whole' ? 'starlight-diff-added' : '');
			}
			const detail =
				fixture.mode === 'mixed'
					? '追加：キャッシュと保存の線。削除：旧DBと旧経路。'
					: fixture.labels || fixture.edgeLabel
						? '文字部分だけを装飾。図形・接続線・矢印は通常のまま。'
						: '';
			rows.push(
				`<article id="${theme}-${fixture.id}"><h3>${fixture.title}</h3>${detail ? `<p>${detail}</p>` : ''}<div class="states"><section><h4>ON</h4><div class="sl-markdown-content">${on}</div></section><section><h4>OFF</h4>${normal ? figure(normal) : '<p>図は表示されません。前後の本文が続きます。</p>'}</section></div><details><summary>見本の D2 入力</summary>${[
					'before',
					'after',
					'merged',
				]
					.filter((key) => fixture[key])
					.map(
						(key) =>
							`<p>${{ before: '変更前', after: '変更後', merged: '一枚の表示用入力（手動合成）' }[key]}</p><pre>${esc(fixture[key])}</pre>`,
					)
					.join('')}</details></article>`,
			);
		}
		panes.push(
			`<section class="theme" data-theme="${theme}"><h2>${theme === 'light' ? 'ライト' : 'ダーク'}</h2>${rows.join('\n')}</section>`,
		);
	}
} finally {
	await d2.dispose();
}
mkdirSync(dirname(output), { recursive: true });
writeFileSync(
	output,
	`<!doctype html>
<html lang="ja" data-starlight-diff="on" data-pagefind-ignore="all"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>図差分の UI 表示見本</title>
<style>${props}\n${bodyCss}
* { box-sizing: border-box; } body { margin: 0; font: 16px/1.7 system-ui, sans-serif; }
header { padding: 1rem; max-width: 80rem; margin: auto; } h1 { font-size: 1.5rem; }
.theme { padding: 1rem; color: var(--sl-color-text); background: var(--sl-color-bg); --sl-content-gap-y: 1.5rem; }
.theme > h2, article { max-width: 80rem; margin-inline: auto; } article { padding-block: 1rem 2rem; border-top: 1px solid var(--sl-color-gray-5); }
h3 { margin: 0 0 .5rem; font-size: 1.2rem; } h4 { margin: 0 0 1rem; } p { margin: .5rem 0 1rem; }
.states { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2rem; } .states > section { min-width: 0; }
figure { margin: 0; } figure + figure { margin-top: 1.5rem; } figcaption { font-size: .875rem; margin-bottom: .5rem; text-decoration: none; }
.diagram { overflow-x: auto; } .diagram > svg { display: block; width: 100%; min-width: 24rem; height: auto; } .diagram:focus-visible { outline: 2px solid var(--sl-color-text-accent); outline-offset: 2px; }
.theme .sample-new :is(.shape > *, path.connection, marker > *) { stroke: var(--sl-color-green-high); }
.theme .sample-old :is(.shape > *, path.connection, marker > *) { stroke: var(--sl-color-red-high); }
.theme .sample-new marker > * { fill: var(--sl-color-green-high); } .theme .sample-old marker > * { fill: var(--sl-color-red-high); }
details { margin-top: 1rem; } pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: .875rem; }
@media(max-width: 50rem) { .states { grid-template-columns: minmax(0, 1fr); gap: 1.5rem; } }
</style><header><h1>図差分の UI 表示見本</h1><p>レビュー用の静的見本。製品の切り替えは既存のヘッダーボタンを使用します。ON／OFF の列や D2 入力の開閉は、この見本の比較用です。</p><p>既存 PoC の入力と公式 D2.js の描画を再利用し、装飾対象は手動指定しています。比較・復元・検索・読み上げの製品実装を検証した成果物ではありません。上下にライト・ダークの全例を掲載しています。</p></header><main>${panes.join('\n')}</main></html>`,
);
console.log(output);
