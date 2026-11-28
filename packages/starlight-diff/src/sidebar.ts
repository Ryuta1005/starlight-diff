import { getCollection } from 'astro:content';
import { posix, sep } from 'node:path';
import getFileChanges, { urlSuffix } from 'virtual:starlight-diff/file-changes';
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

type Sidebar = StarlightRouteData['sidebar'];
type SidebarLink = Extract<Sidebar[number], { type: 'link' }>;

function pageHref(path: string) {
	const base = import.meta.env.BASE_URL.replace(/\/$/, '');
	const segments = path.split('/').filter(Boolean).map(encodeURIComponent);
	if (segments.length === 0) return `${base}${urlSuffix === '.html' ? '/index.html' : '/'}`;
	return `${base}/${segments.join('/')}${urlSuffix}`;
}

function pageSlug(path: string) {
	return path.replace(/(^|\/)index$/, '');
}

function pathKey(href: string, url: URL) {
	const target = new URL(href, url);
	if (target.origin !== url.origin) return;
	return target.pathname
		.replace(/\/$/, '')
		.replace(/\/index\.html$/, '')
		.replace(/\.html$/, '');
}

export const onRequest = defineRouteMiddleware(async ({ locals, url }, next) => {
	await next();
	const route = locals.starlightRoute;
	if (!route.hasSidebar) return;
	const { added, deleted } = await getFileChanges();
	if (added.length === 0 && deleted.length === 0) return;

	const addedPaths = new Set(added);
	const sources = new Map<string, string>();
	for (const { id, filePath } of await getCollection(
		'docs',
		({ data }) => import.meta.env.DEV || !data.draft,
	)) {
		const key = pathKey(pageHref(pageSlug(id)), url);
		if (filePath && key !== undefined)
			sources.set(key, posix.normalize(filePath.split(sep).join('/')));
	}
	const removed = deleted.filter((document) => document.locale === route.locale);
	const removedSources = new Map(removed.map((document) => [document.sourcePath, document]));
	const previousPages = new Map(
		removed.map((document) => {
			const slug = pageSlug(document.path.replace(/\.mdx?$/i, ''));
			return [pathKey(pageHref(slug), url), document] as const;
		}),
	);
	const labels =
		route.lang.toLowerCase().split('-')[0] === 'ja'
			? { added: '追加', deleted: '削除' }
			: { added: 'Added', deleted: 'Deleted' };
	function mark(link: SidebarLink, change: 'added' | 'deleted') {
		link.attrs = {
			...link.attrs,
			'data-starlight-diff': change,
			'aria-label': `${link.attrs['aria-label'] ?? link.label} (${labels[change]})`,
		};
	}
	const current = pathKey(url.href, url);
	const archiveHref = ({ locale, id }: (typeof deleted)[number]) =>
		pageHref(`${locale ? `${locale}/` : ''}diff/deleted/${id}`);
	const folders = new Map<string, { items: Sidebar; depth: number }>();
	const linked = new Set<string>();
	function visit(items: Sidebar, parents: Sidebar[] = []) {
		const containers = [...parents, items];
		for (const entry of items) {
			if (entry.type === 'group') {
				visit(entry.entries, containers);
				continue;
			}
			const key = pathKey(entry.href, url);
			if (key === undefined) continue;
			const source = sources.get(key);
			const document = source ? removedSources.get(source) : previousPages.get(key);
			if (document) {
				entry.label = document.title ?? entry.label;
				entry.href = archiveHref(document);
				entry.isCurrent = pathKey(entry.href, url) === current;
				mark(entry, 'deleted');
				linked.add(document.id);
			} else if (source) {
				if (addedPaths.has(source)) mark(entry, 'added');
				let directory = posix.dirname(source);
				for (let depth = containers.length - 1; depth >= 0; depth--) {
					const previous = folders.get(directory);
					if (!previous || previous.depth < depth)
						folders.set(directory, { items: containers[depth], depth });
					directory = posix.dirname(directory);
				}
			}
		}
	}
	visit(route.sidebar);

	for (const document of removed) {
		if (linked.has(document.id)) continue;
		let directory = posix.dirname(document.sourcePath);
		while (directory !== '.' && !folders.has(directory)) directory = posix.dirname(directory);
		const items = folders.get(directory)?.items ?? route.sidebar;
		const href = archiveHref(document);
		const link: SidebarLink = {
			type: 'link',
			label: document.title ?? document.path,
			href,
			isCurrent: pathKey(href, url) === current,
			badge: undefined,
			attrs: {},
		};
		mark(link, 'deleted');
		items.push(link);
	}
});
