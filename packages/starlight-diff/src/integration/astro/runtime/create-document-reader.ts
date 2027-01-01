import { ChangeType, type Document, type DocumentChangeStatus } from '../../../domain/document/api';
import type { ComparisonResult } from '../../../features/comparison/api';
import {
	createDeletedPages,
	type DeletedPageRouteResolver,
} from '../../../features/deleted-pages/api';

export function createDocumentReader(
	changes: ComparisonResult,
	resolver: DeletedPageRouteResolver,
) {
	const documentsByPath = new Map<string, Document>(
		changes.documents.map((document) => [document.path, document]),
	);
	const changeStatusByPath = new Map<string, DocumentChangeStatus>(
		changes.documentChangeStatuses.map((status) => [status.path, status]),
	);
	return {
		documentFor(path: string) {
			return documentsByPath.get(path);
		},
		changeFor(path: string): Exclude<ChangeType, typeof ChangeType.Deleted> | undefined {
			const changeType = changeStatusByPath.get(path)?.changeType;
			return changeType === ChangeType.Added || changeType === ChangeType.Modified
				? changeType
				: undefined;
		},
		...createDeletedPages(changes.documents, resolver),
	};
}
