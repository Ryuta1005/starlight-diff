import type { Root } from 'hast';
import type { DeletedSource, FileChanges } from '../../comparison/application/prepare-diffs';
import { markdownBody } from '../../markup/parse-markdown';

export type DeletedDocument = Omit<DeletedSource, 'slug' | 'markdown'> & {
	id: string;
	locale?: string;
	previousHref: string;
	href: string;
};

export type DeletedPage = DeletedDocument & { body: Root };

export type RoutedFileChanges = Omit<FileChanges, 'deleted'> & { deleted: DeletedDocument[] };

type RouteResolver = Pick<
	typeof import('virtual:starlight-diff/starlight-routing'),
	'defaultEntryId' | 'routeHref' | 'slugToLocaleData'
>;

export function createFileChangesReader(
	files: FileChanges,
	{ defaultEntryId, routeHref, slugToLocaleData }: RouteResolver,
) {
	const archives = new Map<string, { document: DeletedDocument; markdown: string }>();
	const routed: RoutedFileChanges = {
		...files,
		deleted: files.deleted.map(({ slug, markdown, ...source }) => {
			const entryId = slug ?? defaultEntryId(source.path);
			const { locale } = slugToLocaleData(entryId);
			const id = Buffer.from(source.sourcePath).toString('base64url');
			const document = {
				...source,
				id,
				locale,
				previousHref: routeHref(entryId),
				href: routeHref(`${locale ? `${locale}/` : ''}diff/deleted/${id}`),
			};
			archives.set(id, { document, markdown });
			return document;
		}),
	};
	return {
		files: routed,
		getDeletedPage(id: string | undefined, locale: string | undefined): DeletedPage | undefined {
			if (id === undefined) return;
			const archive = archives.get(id);
			if (!archive || archive.document.locale !== locale) return;
			return { ...archive.document, body: markdownBody(archive.markdown) };
		},
	};
}
