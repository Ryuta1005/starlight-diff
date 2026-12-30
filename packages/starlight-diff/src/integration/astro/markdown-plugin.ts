import { isAbsolute, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HastPluginDefinition, PluginFactoryContext } from 'satteri';

const markLines: HastPluginDefinition = {
	name: 'starlight-diff-positions',
	options: { position: true },
	element: {
		filter: [
			'h1',
			'h2',
			'h3',
			'h4',
			'h5',
			'h6',
			'p',
			'ul',
			'ol',
			'li',
			'pre',
			'blockquote',
			'table',
			'hr',
		],
		visit(node, ctx) {
			if (!node.position) return;
			const { start, end } = node.position;
			const lines = `${start.line}-${end.line}`;
			// Expressive Code replaces the pre, so its parent owns the original range.
			if (node.tagName === 'pre') {
				ctx.wrapNode(node, {
					type: 'element',
					tagName: 'div',
					properties: { 'data-sl-lines': lines },
					children: [],
				});
				return;
			}
			ctx.setProperty(node, 'data-sl-lines', lines);
			if (node.tagName === 'ol') ctx.setProperty(node, 'data-sl-start', node.properties.start ?? 1);
		},
	},
};

export function sourcePositions(docsRoot: string) {
	return ({ fileURL }: Pick<PluginFactoryContext, 'fileURL'>) => {
		if (fileURL?.protocol !== 'file:') return;
		const path = relative(docsRoot, fileURLToPath(fileURL));
		if (isAbsolute(path) || path.startsWith(`..${sep}`)) return;
		return markLines;
	};
}
