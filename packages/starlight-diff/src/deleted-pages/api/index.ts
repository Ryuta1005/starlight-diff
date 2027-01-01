export type { DeletedPageRouteResolver } from '../internal/application/create-deleted-pages';
export { createDeletedPages } from '../internal/application/create-deleted-pages';
export const deletedPageEntrypoint = new URL(
	'../internal/presentation/DeletedPage.astro',
	import.meta.url,
);
