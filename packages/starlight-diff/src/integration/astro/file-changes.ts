import type { Root } from 'hast';
import type { DeletedSource, FileChanges } from '../../comparison/prepare-diffs';
import { markdownBody } from '../../markup/parse-markdown';
import { readMetadata } from '../../markup/read-frontmatter';

export type DeletedDocument = Omit<DeletedSource, 'markdown'> & {
	title?: string;
	id: string;
	locale?: string;
	previousHref: string;
	href: string;
};

export type DeletedPage = DeletedDocument & { body: Root };

export type RoutedFileChanges = {
	changeFor(sourcePath: string): 'added' | 'modified' | undefined;
	deleted: DeletedDocument[];
};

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
		changeFor(sourcePath) {
			const change = files.diffs[sourcePath];
			if (!change) return;
			return change === 'new-page' ? 'added' : 'modified';
		},
		deleted: files.deleted.map(({ markdown, ...source }) => {
			const { title, slug } = readMetadata(markdown);
			const entryId = slug ?? defaultEntryId(source.path);
			const { locale } = slugToLocaleData(entryId);
			const id = Buffer.from(source.sourcePath).toString('base64url');
			const document = {
				...source,
				title,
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
