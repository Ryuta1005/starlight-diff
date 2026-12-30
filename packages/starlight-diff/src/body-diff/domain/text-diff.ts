import { diffArrays, diffWordsWithSpace } from 'diff';

function normalizeQuotes(value: string) {
	return value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

export function compareText(oldText: string, current: string) {
	let oldOffset = 0;
	return diffWordsWithSpace(normalizeQuotes(oldText), normalizeQuotes(current)).map((part) => {
		const value = part.removed
			? oldText.slice(oldOffset, oldOffset + part.value.length)
			: part.value;
		if (!part.added) oldOffset += part.value.length;
		return { ...part, value };
	});
}

function itemText(value: string) {
	return normalizeQuotes(value).replace(/…/g, '...').replace(/\s+/g, ' ').trim();
}

export function compareItems(before: string[], after: string[]) {
	return diffArrays(before.map(itemText), after.map(itemText));
}
