import { prepareDiffs as prepareDiffsFromSources } from '../internal/application/prepare-diffs';
import type { ComparisonProject, SourceOptions } from '../internal/domain/source-change';
import { collectChangedSources } from '../internal/infrastructure/git/read-changed-sources';

export type { BodyDiff, DeletedSource, FileChanges } from '../internal/application/prepare-diffs';
export {
	normalizeDocumentSourcePath,
	resolveDocsPath,
} from '../internal/application/resolve-document-source-path';
export type { ChangeRange, LineRange } from '../internal/domain/change-range';
export type {
	ChangeKind,
	ComparisonProject,
	SourceOptions,
} from '../internal/domain/source-change';

export function prepareDiffs(
	project: ComparisonProject,
	baseBranch: string,
	selection: SourceOptions = {},
) {
	return prepareDiffsFromSources(collectChangedSources, project, baseBranch, selection);
}
