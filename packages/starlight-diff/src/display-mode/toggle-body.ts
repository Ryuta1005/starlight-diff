import { additionWrapperSelector, diffOnlySelector } from './body-diff-selectors';

type RemovedNode = { node: Element; placeholder: Comment };
type AddedWrapper = { wrapper: Element; placeholder: Comment; children: Node[] };
type BodyState = {
	visible?: boolean;
	removed: RemovedNode[];
	wrappers: AddedWrapper[];
};

const bodyStates = new WeakMap<HTMLElement, BodyState>();

function stateFor(body: HTMLElement): BodyState {
	const existing = bodyStates.get(body);
	if (existing) return existing;
	const state: BodyState = {
		removed: [],
		wrappers: [],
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

export function setBodyDiffVisibility(body: HTMLElement, visible: boolean): void {
	const state = stateFor(body);
	if (state.visible === visible) return;
	body.dataset.starlightDiff = visible ? 'on' : 'off';
	if (visible) {
		restoreAdditions(state);
		showRemovedContent(state);
	} else {
		hideRemovedContent(body, state);
		unwrapAdditions(body, state);
	}
	state.visible = visible;
}

export function releaseBodyDiff(body: HTMLElement): void {
	bodyStates.delete(body);
}
