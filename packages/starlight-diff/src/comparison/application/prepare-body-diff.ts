import { collectLineChanges } from '../domain/line-diff';
import { type BodyDiff, planBodyDiff } from '../domain/plan-body-diff';
import type { MarkdownReader } from './ports/markdown-reader';

export function prepareBodyDiff<Node>(
	before: string | undefined,
	after: string,
	readBlocks: MarkdownReader<Node>['readBlocks'],
): BodyDiff<Node> | undefined {
	if (before === undefined) return 'new-page';
	const changes = collectLineChanges(before, after);
	if (!changes.length) return;
	return planBodyDiff(changes, readBlocks(before), readBlocks(after));
}
