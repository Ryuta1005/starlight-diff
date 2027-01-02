import type { CompileOptions, CompileResponse, Connection, D2, Shape } from '@d2lang/d2';
import { diffArrays } from 'diff';

type Target = { kind: 'node'; id: string } | { kind: 'edge'; src: string; dst: string };
type Input = {
	old: CompileResponse;
	current: CompileResponse;
	source: string;
	options: CompileOptions;
	targets: Target[];
	embedding: 'inline' | 'img';
};
type Plan = { target: Target; selector: string; markdown: string };
type Element = Shape | Connection;
type Engine = Pick<D2, 'compile' | 'render' | 'jsVersion'>;

export const scope = 'sld-pine-label';
const versions = new Set(['0.5.2', '0.1.34']);
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const tokens = (value: string) => Array.from(segmenter.segment(value), (part) => part.segment);
const safeLabel = (value: string) =>
	value.length <= 256 && !/[\p{C}\p{Zl}\p{Zp}]|[^\S ]|^ | $| {2}/u.test(value);
const escapeText = (value: string) =>
	// These labels are single-line. NBSP keeps a space between runs in both tested renderers.
	Array.from(value, (char) =>
		char === ' ' ? '&#xa0;' : `&#x${char.codePointAt(0)!.toString(16)};`,
	).join('');

function markup(before: string, after: string) {
	if (!safeLabel(before) || !safeLabel(after)) return null;
	const changes = diffArrays(tokens(before), tokens(after));
	const parts: string[] = [];
	for (const run of changes) {
		const value = run.value.join('');
		if ((run.added || run.removed) && !value.trim()) return null;
		const text = escapeText(value);
		parts.push(
			run.removed ? `<del><em>${text}</em></del>` : run.added ? `<code>${text}</code>` : text,
		);
	}
	return parts.join('');
}

const bare = (id: string) => /^[a-z][a-z0-9_-]*$/.test(id);

function hasLabel(element?: Element): element is Element & { label: string; language: string } {
	return (
		!!element &&
		'label' in element &&
		typeof element.label === 'string' &&
		'language' in element &&
		typeof element.language === 'string'
	);
}

const labelSignature = (element?: Element) =>
	hasLabel(element) ? JSON.stringify([element.label, element.language]) : undefined;

function resolve(figure: CompileResponse, target: Target) {
	if (target.kind === 'node') {
		const shape = figure.diagram.shapes.find((n) => n.id === target.id);
		return bare(target.id) && hasLabel(shape) && shape.type === 'rectangle'
			? { element: shape, selector: target.id }
			: null;
	}
	const { src, dst } = target;
	if (!bare(src) || !bare(dst) || src === dst) return null;
	const matching = figure.diagram.connections.filter(
		(edge) => edge.src === src && edge.dst === dst,
	);
	const selector = `(${src} -> ${dst})[0]`;
	const edge = matching[0];
	return matching.length === 1 && hasLabel(edge) && (edge.sourceID ?? edge.id) === selector
		? { element: edge, selector }
		: null;
}

function createPlan(input: Input): Plan[] | null {
	const plans = new Map<string, Plan>();
	for (const target of input.targets) {
		const old = resolve(input.old, target);
		const now = resolve(input.current, target);
		if (!old || !now || old.element.language || now.element.language) return null;
		if (old.element.label === now.element.label) continue;
		const markdown = markup(old.element.label, now.element.label);
		if (markdown === null) return null;
		plans.set(now.selector, { target, selector: now.selector, markdown });
	}
	return [...plans.values()];
}

function ids(figure: CompileResponse) {
	return JSON.stringify([
		figure.diagram.shapes.map((node) => node.id).sort(),
		figure.diagram.connections.map((edge) => edge.id).sort(),
	]);
}

export async function renderPine(d2: Engine, input: Input) {
	const { old, current } = input;
	const render = (figure: CompileResponse) => d2.render(figure.diagram, figure.renderOptions);
	const bamboo = async (reason: string) => ({
		mode: 'bamboo' as const,
		reason,
		svgs: await Promise.all([render(old), render(current)]),
	});
	if (input.embedding !== 'inline') return bamboo('embedding');
	if (!versions.has(await d2.jsVersion())) return bamboo('version');
	const { themeID, darkThemeID, themeOverrides, darkThemeOverrides, sketch, animateInterval } =
		current.renderOptions;
	if (
		themeID !== 0 ||
		darkThemeID != null ||
		themeOverrides ||
		darkThemeOverrides ||
		sketch ||
		animateInterval
	) {
		return bamboo('render-options');
	}
	const plans = createPlan(input);
	if (!plans) return bamboo('label');
	if (!plans.length) return { mode: 'unchanged' as const, svg: await render(current) };

	// Escape all input before wrapping it. The delimiter and selectors are fixed or allowlisted.
	const overrides = plans.flatMap(({ target, selector, markdown }) => [
		...(target.kind === 'node' ? [`${selector}.shape: rectangle`] : []),
		`${selector}.label: ||md\n${markdown}\n||`,
	]);
	const source = [input.source, ...overrides, ''].join('\n');
	try {
		const union = await d2.compile(source, input.options);
		const all = [...union.diagram.shapes, ...union.diagram.connections];
		if (ids(current) !== ids(union) || all.some((e) => e.classes?.includes(scope))) {
			return bamboo('diagram');
		}
		for (const plan of plans) {
			const resolved = resolve(union, plan.target);
			if (resolved?.element.language !== 'markdown' || resolved.element.label !== plan.markdown) {
				return bamboo('result');
			}
			resolved.element.classes = [...(resolved.element.classes ?? []), scope];
		}
		for (const [untouched, before] of [
			[union.diagram.shapes, current.diagram.shapes],
			[union.diagram.connections, current.diagram.connections],
		] as const) {
			const prior = new Map(before.map((e) => [e.id, e]));
			if (
				untouched.some(
					(e) =>
						!e.classes?.includes(scope) && labelSignature(e) !== labelSignature(prior.get(e.id)),
				)
			) {
				return bamboo('result');
			}
		}
		return { mode: 'pine' as const, svg: await render(union), diagram: union.diagram };
	} catch {
		return bamboo('render');
	}
}
