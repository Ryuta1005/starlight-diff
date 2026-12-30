export const bodyDiffClass = {
	added: 'starlight-diff-added',
	removed: 'starlight-diff-removed',
	addedInline: 'starlight-diff-inline-added',
	removedInline: 'starlight-diff-inline-removed',
	listStartChange: 'starlight-diff-list-start-change',
} as const;

export const bodyDiffAttribute = {
	marker: { html: 'data-starlight-diff-toggle', hast: 'dataStarlightDiffToggle' },
	originalValue: {
		html: 'data-starlight-diff-original-value',
		hast: 'dataStarlightDiffOriginalValue',
	},
	originalValuePresent: {
		html: 'data-starlight-diff-original-value-present',
		hast: 'dataStarlightDiffOriginalValuePresent',
	},
} as const;

export const bodyDiffMarker = {
	addedWrapper: 'added-wrapper',
	addedInline: 'inline-added',
	addedListItem: 'added-item',
	removedBlock: 'removed-block',
	removedInline: 'inline-removed',
	removedListItem: 'removed-item',
	renumberedListItem: 'list-item',
	listStartChange: 'list-start-change',
} as const;

export type BodyDiffMarker = (typeof bodyDiffMarker)[keyof typeof bodyDiffMarker];
