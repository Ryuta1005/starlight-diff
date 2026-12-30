import type { ElementContent, Root, RootContent } from 'hast';
import { markdownToHast } from 'satteri';
import { sourceBody } from './resolve-source-position';

// Keep positions in Git coordinates. Historical MDX is never evaluated.
export function markdownBody(source: string): Root {
	const body = sourceBody(source);
	const root = markdownToHast(body, { features: { gfm: true, rawHtml: false } });
	if (root.type !== 'root') throw new Error('Expected a Markdown document root');
	return root;
}

export function text(node: RootContent): string {
	if (node.type === 'text') return node.value;
	if (node.type !== 'element') return '';
	if (node.tagName === 'img') return String(node.properties.alt ?? '');
	return node.children.map(text).join('');
}

// Render historical markup without reviving its links, images, or controls.
export function removedContent(node: RootContent): ElementContent[] {
	if (node.type !== 'element') return node.type === 'text' ? [node] : [];
	if (node.tagName === 'img') return [{ type: 'text', value: text(node) }];
	const children = node.children.flatMap(removedContent);
	if (node.tagName === 'a' || node.tagName === 'input') return children;
	const { start } = node.properties;
	const properties =
		node.tagName === 'ol' && typeof start === 'number' && Number.isSafeInteger(start)
			? { start }
			: {};
	return [{ ...node, properties, children }];
}
