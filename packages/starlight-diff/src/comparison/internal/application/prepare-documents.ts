import type { Document, DocumentChange } from '../../../document/api';
import type { ComparisonProject, SourceOptions } from '../domain/comparison-options';

export type ChangedDocumentReader = (
	project: ComparisonProject,
	baseBranch: string,
	options?: SourceOptions,
) => Promise<Document[]>;

export interface ComparisonResult {
	documents: Document[];
	documentChanges: DocumentChange[];
}

export async function prepareDocuments(
	readChangedDocuments: ChangedDocumentReader,
	project: ComparisonProject,
	baseBranch: string,
	selection: SourceOptions = {},
): Promise<ComparisonResult> {
	if (typeof baseBranch !== 'string' || baseBranch.trim() === '') {
		const value = typeof baseBranch === 'string' ? JSON.stringify(baseBranch) : typeof baseBranch;
		throw new Error(`starlight-diff: baseBranch ${value} must be a non-empty local branch name`);
	}
	const documents = await readChangedDocuments(project, baseBranch, selection);
	const documentChanges = documents.flatMap((document): DocumentChange[] => {
		const changeType = document.getChangeType();
		return changeType === undefined ? [] : [{ path: document.path, changeType }];
	});
	return { documents, documentChanges };
}
