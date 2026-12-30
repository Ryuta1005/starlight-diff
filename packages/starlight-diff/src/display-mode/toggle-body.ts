import { bodyDiffAttribute, bodyDiffClass } from '../presentation/ui/body-diff/markup';
import {
	additionWrapperSelector,
	diffOnlySelector,
	listItemDiffSelector,
} from './body-diff-selectors';

type RemovedNode = { node: Element; placeholder: Comment };
type AddedWrapper = { wrapper: Element; placeholder: Comment; children: Node[] };
type ListItemSnapshot = {
	item: Element;
	className: string | null;
	value: string | null;
	originalValue: string | null;
	originalValuePresent: boolean;
};
type BodyState = {
	visible?: boolean;
	removed: RemovedNode[];
	wrappers: AddedWrapper[];
	listItems: ListItemSnapshot[];
};

const bodyStates = new WeakMap<HTMLElement, BodyState>();

// Items renumbered or marked by the renderer carry the original value as metadata;
// items without it keep whatever value they have when first read.
function snapshotListItem(item: HTMLElement): ListItemSnapshot {
	const originalValueFlag = item.getAttribute(bodyDiffAttribute.originalValuePresent.html);
	return {
		item,
		className: item.getAttribute('class'),
		value: item.getAttribute('value'),
		originalValue:
			originalValueFlag !== null
				? item.getAttribute(bodyDiffAttribute.originalValue.html)
				: item.getAttribute('value'),
		originalValuePresent:
			originalValueFlag === null ? item.hasAttribute('value') : originalValueFlag === 'true',
	};
}

function stateFor(body: HTMLElement): BodyState {
	const existing = bodyStates.get(body);
	if (existing) return existing;
	const state: BodyState = {
		removed: [],
		wrappers: [],
		listItems: Array.from(
			body.querySelectorAll<HTMLElement>(listItemDiffSelector),
			snapshotListItem,
		),
	};
	bodyStates.set(body, state);
	return state;
}

function hideRemovedContent(body: HTMLElement, state: BodyState) {
	for (const node of body.querySelectorAll(diffOnlySelector)) {
		if (state.removed.some(({ node: current }) => current === node)) continue;
		const placeholder = body.ownerDocument.createComment('starlight-diff-removed');
		node.replaceWith(placeholder);
		state.removed.push({ node, placeholder });
	}
}

function showRemovedContent(state: BodyState) {
	for (const { node, placeholder } of state.removed) {
		if (placeholder.parentNode) placeholder.replaceWith(node);
	}
	state.removed = [];
}

function unwrapAdditions(body: HTMLElement, state: BodyState) {
	for (const wrapper of body.querySelectorAll<HTMLElement>(additionWrapperSelector)) {
		if (state.wrappers.some(({ wrapper: current }) => current === wrapper)) continue;
		const placeholder = body.ownerDocument.createComment('starlight-diff-added');
		const parent = wrapper.parentNode;
		if (!parent) continue;
		const children = Array.from(wrapper.childNodes);
		parent.insertBefore(placeholder, wrapper);
		for (const child of children) parent.insertBefore(child, placeholder);
		wrapper.remove();
		state.wrappers.push({ wrapper, placeholder, children });
	}
}

function restoreAdditions(state: BodyState) {
	for (const { wrapper, placeholder, children } of state.wrappers) {
		const parent = placeholder.parentNode;
		if (!parent) continue;
		for (const child of children) {
			if (child.parentNode === parent) wrapper.append(child);
		}
		placeholder.replaceWith(wrapper);
	}
	state.wrappers = [];
}

function setListItemDisplay(state: BodyState, visible: boolean) {
	for (const { item, className, value, originalValue, originalValuePresent } of state.listItems) {
		if (visible) {
			if (className === null) item.removeAttribute('class');
			else item.setAttribute('class', className);
			if (value === null) item.removeAttribute('value');
			else item.setAttribute('value', value);
		} else {
			const classes = (className ?? '').split(/\s+/).filter(Boolean);
			const withoutAdded = classes.filter((name) => name !== bodyDiffClass.added);
			if (withoutAdded.length) item.setAttribute('class', withoutAdded.join(' '));
			else item.removeAttribute('class');
			if (originalValuePresent && originalValue !== null) item.setAttribute('value', originalValue);
			else item.removeAttribute('value');
		}
	}
}

export function setBodyDiffVisibility(body: HTMLElement, visible: boolean): void {
	const state = stateFor(body);
	if (state.visible === visible) return;
	body.dataset.starlightDiff = visible ? 'on' : 'off';
	if (visible) {
		restoreAdditions(state);
		showRemovedContent(state);
		setListItemDisplay(state, true);
	} else {
		hideRemovedContent(body, state);
		unwrapAdditions(body, state);
		setListItemDisplay(state, false);
	}
	state.visible = visible;
}

export function releaseBodyDiff(body: HTMLElement): void {
	bodyStates.delete(body);
}
