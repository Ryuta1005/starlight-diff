import type { StarlightRouteData } from '@astrojs/starlight/route-data';
import type { DeletedSource, FileChanges } from '../../comparison/application/prepare-diffs.js';

export type DeletedDocument = Omit<DeletedSource, 'slug'> & {
	id: string;
	locale?: string;
	previousHref: string;
	href: string;
};

export type RoutedFileChanges = Omit<FileChanges, 'deleted'> & { deleted: DeletedDocument[] };

type RouteResolver = Pick<
	typeof import('virtual:starlight-diff/starlight-routing'),
	'defaultEntryId' | 'routeHref' | 'slugToLocaleData'
>;

export function getStarlightRoute(locals: App.Locals): StarlightRouteData | undefined {
	try {
		return locals.starlightRoute;
	} catch {
		// Starlight's getter throws when a component is rendered outside a Starlight page.
		return undefined;
	}
}

export function routeFileChanges(
	files: FileChanges,
	{ defaultEntryId, routeHref, slugToLocaleData }: RouteResolver,
): RoutedFileChanges {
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
