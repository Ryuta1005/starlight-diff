export type { DeletedPageRouteResolver } from '../internal/application/createDeletedPages';
export { createDeletedPages } from '../internal/application/createDeletedPages';
export const deletedPageEntrypoint = new URL(
	'../internal/presentation/DeletedPage.astro',
	import.meta.url,
);
