import { ChangeType, type Document, type DocumentChange } from '../../../domain/document/api';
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
	const changesByPath = new Map<string, DocumentChange>(
		changes.documentChanges.map((change) => [change.path, change]),
	);
	return {
		documentFor(path: string) {
			return documentsByPath.get(path);
		},
		changeFor(path: string): Exclude<ChangeType, typeof ChangeType.Deleted> | undefined {
			const changeType = changesByPath.get(path)?.changeType;
			return changeType === ChangeType.Added || changeType === ChangeType.Modified
				? changeType
				: undefined;
		},
		...createDeletedPages(changes.documents, resolver),
	};
}
