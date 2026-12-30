import type { Element, ElementContent, RootContent } from 'hast';

export function text(node: RootContent): string {
	if (node.type === 'text') return node.value;
	if (node.type !== 'element') return '';
	if (node.tagName === 'img') return String(node.properties.alt ?? '');
	return node.children.map(text).join('');
}

export function listItems(list: Element): Element[] {
	return list.children.filter(
		(child): child is Element => child.type === 'element' && child.tagName === 'li',
	);
}

export function ascendingListStart(node: Element): number | undefined {
	if (node.tagName !== 'ol' || node.properties.reversed) return;
	const firstItem = listItems(node)[0];
	if (!firstItem || firstItem.properties.value !== undefined) return;
	const start = node.properties.start ?? 1;
	return typeof start === 'number' && Number.isInteger(start) ? start : undefined;
}

export function classes(node: Element): string[] {
	const value = node.properties.className;
	return Array.isArray(value) ? value.map(String) : [];
}

// Render historical markup without reviving its links, images, or controls.
export function removedContent(node: RootContent): ElementContent[] {
	if (node.type !== 'element') return node.type === 'text' ? [node] : [];
	if (node.tagName === 'img') return [{ type: 'text', value: text(node) }];
	const children = node.children.flatMap(removedContent);
	if (node.tagName === 'a' || node.tagName === 'input') return children;
	return [{ ...node, properties: {}, children }];
}
