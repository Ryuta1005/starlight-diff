import type { Element, RootContent } from 'hast';

export function text(node: RootContent): string {
	if (node.type === 'text') return node.value;
	if (node.type !== 'element') return '';
	if (node.tagName === 'img') return String(node.properties.alt ?? '');
	return node.children.map(text).join('');
}

export function normalizeQuotes(value: string) {
	return value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

export function blockSignature(node: Element): string {
	if (node.tagName === 'ul' || node.tagName === 'ol') {
		const items = node.children.filter(
			(child): child is Element => child.type === 'element' && child.tagName === 'li',
		);
		return `${node.tagName}:${items.map((item) => blockSignature(item)).join('\n')}`;
	}
	const value = text(node);
	if (node.tagName === 'pre') return `pre:${value.trimEnd()}`;
	return `${node.tagName}:${normalizeQuotes(value).replace(/…/g, '...').replace(/\s+/g, ' ').trim()}`;
}
