import { prepareDocuments as prepareDocumentsFromSources } from '../internal/application/prepare-documents';
import type { ComparisonProject, SourceOptions } from '../internal/domain/comparison-options';
import { collectChangedDocuments } from '../internal/infrastructure/git/read-changed-sources';

export type { ComparisonResult } from '../internal/application/prepare-documents';
export type { ComparisonProject, SourceOptions } from '../internal/domain/comparison-options';
export {
	normalizeDocumentSourcePath,
	resolveDocsPath,
} from '../internal/domain/document-source-path';

export function compareDocuments(
	project: ComparisonProject,
	baseBranch: string,
	selection: SourceOptions = {},
) {
	return prepareDocumentsFromSources(collectChangedDocuments, project, baseBranch, selection);
}
