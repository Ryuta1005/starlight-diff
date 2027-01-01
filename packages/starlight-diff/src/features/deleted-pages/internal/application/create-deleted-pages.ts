import type { Root } from 'hast';
import { ChangeType, type Document } from '../../../../domain/document/api';
import { markdownBody } from '../../../../shared/markup/api';
import { readMetadata } from './read-deleted-metadata';

type DeletedDocument = {
	path: string;
	title?: string;
	id: string;
	locale?: string;
	directory: string;
	href: string;
};

type DeletedPage = DeletedDocument & { body: Root };

export interface DeletedPageRouteResolver {
	sourcePathToDocsRelative(path: string): string;
	defaultEntryId(path: string): string;
	routeHref(id: string): string;
	slugToLocaleData(id: string): { locale?: string };
}

export function createDeletedPages(
	documents: Document[],
	{
		sourcePathToDocsRelative,
		defaultEntryId,
		routeHref,
		slugToLocaleData,
	}: DeletedPageRouteResolver,
) {
	const archives = new Map<string, { document: DeletedDocument; markdown: string }>();
	const deleted = documents.flatMap((source) => {
		const change = source.getDocumentChange();
		if (change?.type !== ChangeType.Deleted) return [];
		const markdown = change.before;
		const path = sourcePathToDocsRelative(source.path);
		const { title, slug } = readMetadata(markdown);
		const entryId = slug ?? defaultEntryId(path);
		const { locale } = slugToLocaleData(entryId);
		const id = Buffer.from(source.path).toString('base64url');
		// A custom slug may have a different locale and directory than the original file.
		const folder = path.slice(0, path.lastIndexOf('/') + 1);
		const prefix = slugToLocaleData(path).locale;
		const directory =
			prefix && folder.startsWith(`${prefix}/`) ? folder.slice(prefix.length + 1) : folder;
		const document: DeletedDocument = {
			path,
			title,
			id,
			locale,
			directory: directory || './',
			href: routeHref(`${locale ? `${locale}/` : ''}diff/deleted/${id}`),
		};
		archives.set(id, { document, markdown });
		return [document];
	});
	return {
		deleted,
		getDeletedPage(id: string | undefined, locale: string | undefined): DeletedPage | undefined {
			if (id === undefined) return;
			const archive = archives.get(id);
			if (!archive || archive.document.locale !== locale) return;
			return { ...archive.document, body: markdownBody(archive.markdown) };
		},
	};
}
