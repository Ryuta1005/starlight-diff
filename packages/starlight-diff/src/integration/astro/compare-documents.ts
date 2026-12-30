import type { ComparisonProject } from '../../comparison/application/ports/changed-source-reader';
import { type ComparisonOptions, prepareDiffs } from '../../comparison/application/prepare-diffs';
import { collectChangedSources } from '../../comparison/infrastructure/git/git-source-adapter';
import { markdownReader } from '../../comparison/infrastructure/markdown/markdown-reader';

export function compareDocuments(
	project: ComparisonProject,
	baseBranch: string,
	options: ComparisonOptions,
) {
	return prepareDiffs(collectChangedSources, markdownReader, project, baseBranch, options);
}
