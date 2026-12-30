export const bodyDiffClass = {
	added: 'starlight-diff-added',
	removed: 'starlight-diff-removed',
	addedInline: 'starlight-diff-inline-added',
	removedInline: 'starlight-diff-inline-removed',
} as const;

export const bodyDiffAttribute = {
	marker: { html: 'data-starlight-diff-toggle', hast: 'dataStarlightDiffToggle' },
} as const;

export const bodyDiffMarker = {
	addedWrapper: 'added-wrapper',
	addedInline: 'inline-added',
	removedBlock: 'removed-block',
	removedInline: 'inline-removed',
} as const;

export type BodyDiffMarker = (typeof bodyDiffMarker)[keyof typeof bodyDiffMarker];
