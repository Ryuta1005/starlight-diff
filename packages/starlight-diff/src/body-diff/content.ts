import type { Element } from 'hast';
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
