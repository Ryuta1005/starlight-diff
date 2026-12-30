import { posix } from 'node:path';
import { routeHref, slugToLocaleData } from 'virtual:starlight-diff/starlight-routing';
import { slug } from 'github-slugger';
import type { DeletedSource, FileChanges } from '../../comparison/application/prepare-diffs.js';

export type DeletedDocument = Omit<DeletedSource, 'slug'> & {
	id: string;
	locale?: string;
	previousHref: string;
	href: string;
};

export type RoutedFileChanges = Omit<FileChanges, 'deleted'> & { deleted: DeletedDocument[] };

function defaultEntryId(path: string) {
	const withoutExtension = path.slice(0, path.length - posix.extname(path).length);
	return withoutExtension
		.split('/')
		.map((segment) => slug(segment))
		.join('/')
		.replace(/\/index$/, '');
}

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
