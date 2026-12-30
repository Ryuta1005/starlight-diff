import type { Element, ElementContent } from 'hast';
import { type BodyDiffMarker, bodyDiffAttribute, bodyDiffClass, bodyDiffMarker } from './markup';

interface BodyDiffElementDefinition {
	tagName: keyof HTMLElementTagNameMap;
	className: (typeof bodyDiffClass)[keyof typeof bodyDiffClass];
	marker?: BodyDiffMarker;
	excludeFromSearch?: true;
}

const addedText = { tagName: 'ins', className: bodyDiffClass.addedInline } as const;
const removedText = { tagName: 'del', className: bodyDiffClass.removedInline } as const;

export const bodyDiffElement = {
	addedWrapper: {
		tagName: 'div',
		className: bodyDiffClass.added,
		marker: bodyDiffMarker.addedWrapper,
	},
	addedInline: { ...addedText, marker: bodyDiffMarker.addedInline },
	removedInline: { ...removedText, excludeFromSearch: true, marker: bodyDiffMarker.removedInline },
	removedBlock: {
		tagName: 'div',
		className: bodyDiffClass.removed,
		marker: bodyDiffMarker.removedBlock,
		excludeFromSearch: true,
	},
	removedListItem: {
		tagName: 'li',
		className: bodyDiffClass.removed,
		marker: bodyDiffMarker.removedListItem,
	},
	listStartChange: {
		tagName: 'span',
		className: bodyDiffClass.listStartChange,
		marker: bodyDiffMarker.listStartChange,
		excludeFromSearch: true,
	},
	previousListStart: removedText,
	currentListStart: addedText,
} as const satisfies Record<string, BodyDiffElementDefinition>;

export function createBodyDiffElement(
	definition: BodyDiffElementDefinition,
	children: ElementContent[],
): Element {
	const { tagName, className, marker, excludeFromSearch } = definition;
	const properties: Element['properties'] = { className: [className] };
	if (marker !== undefined) properties[bodyDiffAttribute.marker.hast] = marker;
	if (excludeFromSearch) properties.dataPagefindIgnore = true;
	return { type: 'element', tagName, properties, children };
}
