import type { ComparisonProject } from '../../comparison/application/ports/changed-source-reader.js';
import {
	type ComparisonOptions,
	prepareDiffs,
} from '../../comparison/application/prepare-diffs.js';
import { collectChangedSources } from '../../comparison/infrastructure/git/git-source-adapter.js';
import { markdownReader } from '../../comparison/infrastructure/markdown/markdown-reader.js';

export function compareDocuments(
	project: ComparisonProject,
	baseBranch: string,
	options: ComparisonOptions,
) {
	return prepareDiffs(collectChangedSources, markdownReader, project, baseBranch, options);
}
