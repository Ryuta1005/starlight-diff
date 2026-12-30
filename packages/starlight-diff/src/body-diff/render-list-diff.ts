import type { Element } from 'hast';
import { bodyDiffElement, createBodyDiffElement } from '../presentation/ui/body-diff/elements';
import {
	bodyDiffAttribute,
	bodyDiffClass,
	bodyDiffMarker,
} from '../presentation/ui/body-diff/markup';
import { ascendingListStart, classes, listItems, removedContent, text } from './content';
import { compareItems } from './domain/text-diff';

function listStartNote(before: number, after: number): Element {
	return createBodyDiffElement(bodyDiffElement.listStartChange, [
		createBodyDiffElement(bodyDiffElement.previousListStart, [
			{ type: 'text', value: `${before} →` },
		]),
		createBodyDiffElement(bodyDiffElement.currentListStart, [
			{ type: 'text', value: String(after) },
		]),
	]);
}

// Matches the rendered list items to the old ones and marks removed and added items in place.
// A start change is shown outside the list to avoid creating an extra numbered item.
export function applyListDiff(current: Element, previous: Element) {
	const oldItems = listItems(previous);
	const newItems = listItems(current);
	const edits = compareItems(oldItems.map(text), newItems.map(text));
	if (edits.every(({ added, removed }) => !added && !removed)) {
		const before = ascendingListStart(previous);
		const after = ascendingListStart(current);
		if (
			before !== undefined &&
			after !== undefined &&
			before !== after &&
			Number(current.properties.dataSlStart) === after
		)
			return { changed: true, note: listStartNote(before, after) };
		return { changed: false };
	}
	if (current.tagName === 'ol' && edits.some(({ removed }) => removed)) {
		// Keep the current numbering when historical items are inserted into the list.
		const step = current.properties.reversed ? -1 : 1;
		let number = Number(current.properties.start ?? (step < 0 ? newItems.length : 1));
		for (const item of newItems) {
			const originalValue = item.properties.value;
			item.properties[bodyDiffAttribute.originalValue.hast] =
				originalValue === undefined ? '' : String(originalValue);
			item.properties[bodyDiffAttribute.originalValuePresent.hast] =
				originalValue === undefined ? 'false' : 'true';
			if (item.properties[bodyDiffAttribute.marker.hast] === undefined)
				item.properties[bodyDiffAttribute.marker.hast] = bodyDiffMarker.renumberedListItem;
			number = Number(item.properties.value ?? number);
			item.properties.value = String(number);
			number += step;
		}
	}
	let offset = 0;
	let oldOffset = 0;
	current.children = edits.flatMap(({ added, removed, value }) => {
		const oldStart = oldOffset;
		if (!added) oldOffset += value.length;
		if (removed)
			return oldItems
				.slice(oldStart, oldOffset)
				.map((item) =>
					createBodyDiffElement(
						bodyDiffElement.removedListItem,
						item.children.flatMap(removedContent),
					),
				);
		const nodes = newItems.slice(offset, offset + value.length);
		offset += value.length;
		if (added)
			for (const node of nodes) {
				node.properties.className = [...classes(node), bodyDiffClass.added];
				node.properties[bodyDiffAttribute.marker.hast] = bodyDiffMarker.addedListItem;
			}
		return nodes;
	});
	return { changed: true };
}
