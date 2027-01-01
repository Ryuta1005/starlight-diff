import { prepareDocuments as prepareDocumentsFromSources } from '../internal/application/prepareDocuments';
import type { ComparisonProject, SourceOptions } from '../internal/domain/comparisonOptions';
import { collectChangedDocuments } from '../internal/infrastructure/git/readChangedSources';

export type { ComparisonResult } from '../internal/application/prepareDocuments';
export type { ComparisonProject, SourceOptions } from '../internal/domain/comparisonOptions';
export {
	normalizeDocumentSourcePath,
	resolveDocsPath,
} from '../internal/domain/documentSourcePath';

export function compareDocuments(
	project: ComparisonProject,
	baseBranch: string,
	selection: SourceOptions = {},
) {
	return prepareDocumentsFromSources(collectChangedDocuments, project, baseBranch, selection);
}
