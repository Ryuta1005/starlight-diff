export type {
	DeletedDocument,
	DeletedPage,
	RoutedFileChanges,
} from '../internal/application/create-deleted-pages';
export { createFileChangesReader } from '../internal/application/create-deleted-pages';
export const deletedPageEntrypoint = new URL(
	'../internal/presentation/DeletedPage.astro',
	import.meta.url,
);
