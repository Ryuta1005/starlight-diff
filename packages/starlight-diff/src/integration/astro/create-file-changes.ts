import type { ChangeKind, FileChanges } from '../../comparison/api';
import {
	createDeletedPages,
	type DeletedDocument,
	type DeletedPageRouteResolver,
} from '../../deleted-pages/api';

export function createFileChangesReader(changes: FileChanges, resolver: DeletedPageRouteResolver) {
	const deletedPages = createDeletedPages(changes.deleted, resolver);
	const deleted: DeletedDocument[] = deletedPages.deleted;
	return {
		changeFor(sourcePath: string): Exclude<ChangeKind, 'deleted'> | undefined {
			const change = changes.diffs[sourcePath];
			if (!change) return;
			return change === 'new-page' ? 'added' : 'modified';
		},
		deleted,
		getDeletedPage: deletedPages.getDeletedPage,
	};
}
