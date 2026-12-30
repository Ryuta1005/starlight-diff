import getFileChanges from 'virtual:starlight-diff/file-changes';
import { fileOutput, routes } from 'virtual:starlight-diff/starlight-routing';
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { normalizeDocumentSourcePath } from '../comparison/document-source-path';

type Sidebar = StarlightRouteData['sidebar'];
type SidebarLink = Extract<Sidebar[number], { type: 'link' }>;

function pathKey(href: string, url: URL) {
	const target = new URL(href, url);
	if (target.origin !== url.origin) return;
	// A trailing slash in file format follows the slug, including any literal .html suffix.
	if (fileOutput && target.pathname.endsWith('/')) return target.pathname.slice(0, -1);
	return target.pathname
		.replace(/\/$/, '')
		.replace(/\/index\.html$/, '')
		.replace(/\.html$/, '');
}

export const onRequest = defineRouteMiddleware(async ({ locals, url }, next) => {
	await next();
	const route = locals.starlightRoute;
	if (!route.hasSidebar) return;
	const { changeFor, deleted } = await getFileChanges(locals);
	const labels =
		route.lang.toLowerCase().split('-')[0] === 'ja'
			? { added: '追加', modified: '修正', deleted: '削除', group: '削除されたページ' }
			: { added: 'Added', modified: 'Modified', deleted: 'Deleted', group: 'Deleted pages' };

	const sources = new Map<string, string>();
	for (const { href, filePath } of routes) {
		const key = pathKey(href, url);
		if (key !== undefined && filePath) sources.set(key, normalizeDocumentSourcePath(filePath));
	}
	function markCurrentLinks(items: Sidebar) {
		for (const entry of items) {
			if (entry.type === 'group') {
				markCurrentLinks(entry.entries);
				continue;
			}
			const key = pathKey(entry.href, url);
			if (key === undefined) continue;
			const source = sources.get(key);
			if (!source) continue;
			const change = changeFor(source);
			if (!change) continue;

			const originalLabel = entry.attrs['aria-label'];
			entry.attrs = {
				...entry.attrs,
				'data-starlight-diff': change,
				'data-starlight-diff-label': `${originalLabel ?? entry.label} (${labels[change]})`,
			};
			if (originalLabel !== undefined)
				entry.attrs['data-starlight-diff-original-label'] = originalLabel;
		}
	}
	markCurrentLinks(route.sidebar);

	const removed = deleted.filter((document) => document.locale === route.locale);
	if (!removed.length) return;
	const current = pathKey(url.href, url);
	const entries = removed.map(({ title, path, directory, href }): SidebarLink => {
		const label = title ?? path;
		return {
			type: 'link',
			label,
			href,
			isCurrent: pathKey(href, url) === current,
			badge: { text: directory, class: 'starlight-diff-directory', variant: 'default' },
			attrs: {
				'data-starlight-diff': 'deleted',
				'aria-label': `${label} ${directory} (${labels.deleted})`,
			},
		};
	});
	route.sidebar.push({
		type: 'group',
		label: labels.group,
		entries,
		collapsed: false,
		badge: undefined,
	});
});
