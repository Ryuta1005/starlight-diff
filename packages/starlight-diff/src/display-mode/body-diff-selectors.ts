import {
	type BodyDiffMarker,
	bodyDiffAttribute,
	bodyDiffMarker,
} from '../presentation/ui/body-diff/markup';

function bodyDiffSelector(...markers: BodyDiffMarker[]): string {
	return markers.map((marker) => `[${bodyDiffAttribute.marker.html}="${marker}"]`).join(', ');
}

export const diffOnlySelector = bodyDiffSelector(
	bodyDiffMarker.removedBlock,

	bodyDiffMarker.removedInline,
);

export const additionWrapperSelector = bodyDiffSelector(
	bodyDiffMarker.addedWrapper,
	bodyDiffMarker.addedInline,
);
