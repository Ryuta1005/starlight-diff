import {
	defaultEntryId,
	routeHref,
	slugToLocaleData,
} from 'virtual:starlight-diff/starlight-routing';
import type { DeletedSource, FileChanges } from '../../comparison/application/prepare-diffs.js';

export type DeletedDocument = Omit<DeletedSource, 'slug'> & {
	id: string;
	locale?: string;
	previousHref: string;
	href: string;
};

export type RoutedFileChanges = Omit<FileChanges, 'deleted'> & { deleted: DeletedDocument[] };

export function routeFileChanges(files: FileChanges): RoutedFileChanges {
	return {
		...files,
		deleted: files.deleted.map(({ slug, ...source }) => {
			const entryId = slug ?? defaultEntryId(source.path);
			const { locale } = slugToLocaleData(entryId);
			const id = Buffer.from(source.sourcePath).toString('base64url');
			return {
				...source,
				id,
				locale,
				previousHref: routeHref(entryId),
				href: routeHref(`${locale ? `${locale}/` : ''}diff/deleted/${id}`),
			};
		}),
	};
}
