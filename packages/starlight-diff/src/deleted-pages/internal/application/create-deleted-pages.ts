import type { Root } from 'hast';
import type { DeletedSource } from '../../../comparison/api';
import { markdownBody } from '../../../markup/api';
import { readMetadata } from './read-deleted-metadata';

export type DeletedDocument = Omit<DeletedSource, 'markdown'> & {
	title?: string;
	id: string;
	locale?: string;
	directory: string;
	href: string;
};

export type DeletedPage = DeletedDocument & { body: Root };

export interface DeletedPageRouteResolver {
	defaultEntryId(path: string): string;
	routeHref(id: string): string;
	slugToLocaleData(id: string): { locale?: string };
}

export function createDeletedPages(
	sources: DeletedSource[],
	{ defaultEntryId, routeHref, slugToLocaleData }: DeletedPageRouteResolver,
) {
	const archives = new Map<string, { document: DeletedDocument; markdown: string }>();
	const deleted = sources.map(({ markdown, ...source }) => {
		const { title, slug } = readMetadata(markdown);
		const entryId = slug ?? defaultEntryId(source.path);
		const { locale } = slugToLocaleData(entryId);
		const id = Buffer.from(source.sourcePath).toString('base64url');
		// A custom slug may have a different locale and directory than the original file.
		const folder = source.path.slice(0, source.path.lastIndexOf('/') + 1);
		const prefix = slugToLocaleData(source.path).locale;
		const directory =
			prefix && folder.startsWith(`${prefix}/`) ? folder.slice(prefix.length + 1) : folder;
		const document = {
			...source,
			title,
			id,
			locale,
			directory: directory || './',
			href: routeHref(`${locale ? `${locale}/` : ''}diff/deleted/${id}`),
		};
		archives.set(id, { document, markdown });
		return document;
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
