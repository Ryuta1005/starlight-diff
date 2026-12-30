import type getFileChanges from 'virtual:starlight-diff/file-changes';
import type { StarlightRouteData } from '@astrojs/starlight/route-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest } from './mark-sidebar-changes';

type Sidebar = StarlightRouteData['sidebar'];
type Link = Extract<Sidebar[number], { type: 'link' }>;
type Group = Extract<Sidebar[number], { type: 'group' }>;
type Route = Pick<StarlightRouteData, 'hasSidebar' | 'lang' | 'locale' | 'sidebar'>;
type CurrentRoute = { href: string; filePath?: string };
type FileChanges = Awaited<ReturnType<typeof getFileChanges>>;

const astro = vi.hoisted(() => ({
	routes: [] as CurrentRoute[],
	getFileChanges: vi.fn<() => Promise<FileChanges>>(),
	fileOutput: false,
}));

vi.mock('virtual:starlight-diff/starlight-routing', () => ({
	routes: astro.routes,
	get fileOutput() {
		return astro.fileOutput;
	},
}));
vi.mock('virtual:starlight-diff/file-changes', () => ({
	default: astro.getFileChanges,
}));

function currentRoutes(...routes: CurrentRoute[]) {
	astro.routes.push(...routes);
}

function link(label: string, href: string, attrs: Link['attrs'] = {}): Link {
	return { type: 'link', label, href, attrs, isCurrent: false, badge: undefined };
}

function group(label: string, entries: Sidebar): Group {
	return { type: 'group', label, entries, collapsed: false, badge: undefined };
}

function request(
	sidebar: Sidebar,
	{ path = '/manual/', ...route }: Partial<Route> & { path?: string } = {},
) {
	const starlightRoute: Route = {
		hasSidebar: true,
		lang: 'en',
		locale: undefined,
		sidebar,
		...route,
	};
	const context = {
		locals: { starlightRoute },
		url: new URL(path, 'https://docs.example.invalid'),
	};
	const next = vi.fn(async () => {});
	// Astro supplies the full context in production. This middleware reads only locals and url.
	return onRequest(context as Parameters<typeof onRequest>[0], next);
}

beforeEach(() => {
	vi.resetAllMocks();
	astro.routes.length = 0;
	astro.fileOutput = false;
	astro.getFileChanges.mockResolvedValue({ changeFor: () => undefined, deleted: [] });
});

describe('sidebar route middleware', () => {
	it('avoids comparing sources on a route without a sidebar', async () => {
		const item = link('Overview', '/manual/');
		await request([item], { hasSidebar: false });

		expect(item.attrs).toEqual({});
		expect(astro.getFileChanges).not.toHaveBeenCalled();
	});

	it('keeps the existing sidebar when comparison finds no changed files', async () => {
		const sidebar = [link('Overview', '/manual/')];
		currentRoutes({ href: '/manual/', filePath: 'src/content/docs/index.md' });
		await request(sidebar);

		expect(sidebar).toEqual([link('Overview', '/manual/')]);
	});

	it.each([
		{ suffix: '/', home: '/manual/', edit: '/manual/ja/%E6%A6%82%E8%A6%81/' },
		{ suffix: '', home: '/manual', edit: '/manual/ja/%E6%A6%82%E8%A6%81' },
		{ suffix: '.html', home: '/manual/index.html', edit: '/manual/ja/%E6%A6%82%E8%A6%81.html' },
	])(
		'matches root and encoded collection routes for URL suffix "$suffix"',
		async ({ home, edit }) => {
			currentRoutes(
				{ href: '/manual/', filePath: 'src/content/docs/index.md' },
				{ href: '/manual/ja/概要/', filePath: 'src/content/docs/ja/概要/index.md' },
			);
			astro.getFileChanges.mockResolvedValue({
				changeFor: (source) =>
					new Map<string, 'added' | 'modified'>([
						['src/content/docs/index.md', 'added'],
						['src/content/docs/ja/概要/index.md', 'modified'],
					]).get(source),
				deleted: [],
			});
			const added = link('ホーム', home);
			const modified = link('概要', edit, { 'aria-label': '読み上げ名', title: '説明' });
			const external = link('External', `https://elsewhere.example.invalid${edit}`);
			const unrelated = link('Missing source', '/manual/unknown/');
			const sidebar = [group('Manual', [added, modified, external, unrelated])];

			await request(sidebar, { lang: 'ja-JP' });

			expect(added.attrs).toEqual({
				'data-starlight-diff-label': 'ホーム (追加)',
				'data-starlight-diff': 'added',
			});
			expect(modified.attrs).toEqual({
				'aria-label': '読み上げ名',
				'data-starlight-diff-original-label': '読み上げ名',
				'data-starlight-diff-label': '読み上げ名 (修正)',
				'data-starlight-diff': 'modified',
				title: '説明',
			});
			expect(external.attrs).toEqual({});
			expect(unrelated.attrs).toEqual({});
		},
	);

	it('matches a literal .html slug with a trailing slash during file-format development', async () => {
		astro.fileOutput = true;
		const item = link('Literal slug', 'https://docs.example.invalid/manual/ja/guide.html/');
		const filePath = 'src/content/docs/ja/guide.md';
		currentRoutes({ href: '/manual/ja/guide.html.html', filePath });
		astro.getFileChanges.mockResolvedValue({ changeFor: () => 'modified', deleted: [] });

		await request([item], { path: '/manual/ja/guide.html/', locale: 'ja' });

		expect(item.attrs['data-starlight-diff']).toBe('modified');
	});

	it('marks routes with a source and leaves routes without a source unmarked', async () => {
		const document = link('Document', '/manual/current/');
		document.isCurrent = true;
		document.badge = { text: 'Beta', variant: 'caution' };
		const missingPath = link('Unknown', '/manual/unknown/');
		currentRoutes(
			{ href: '/manual/current/', filePath: 'src/content/docs/current.md' },
			{ href: '/manual/unknown/' },
		);
		astro.getFileChanges.mockResolvedValue({
			changeFor: () => 'added',
			deleted: [],
		});

		await request([document, missingPath], { path: '/manual/current/' });

		expect(document).toEqual({
			...link('Document', '/manual/current/', {
				'data-starlight-diff-label': 'Document (Added)',
				'data-starlight-diff': 'added',
			}),
			isCurrent: true,
			badge: { text: 'Beta', variant: 'caution' },
		});
		expect(missingPath.attrs).toEqual({});
	});

	describe('deleted pages', () => {
		const deletedEnglishPage = {
			id: 'old-en',
			locale: 'en',
			path: 'en/old.md',
			directory: './',
			href: '/manual/en/diff/deleted/old-en/',
			sourcePath: 'src/content/docs/en/old.md',
		};

		it('omits the group when only another locale has deleted pages', async () => {
			const sidebar: Sidebar = [];
			astro.getFileChanges.mockResolvedValue({
				changeFor: () => undefined,
				deleted: [deletedEnglishPage],
			});

			await request(sidebar, { locale: 'ja', lang: 'ja' });

			expect(sidebar).toEqual([]);
		});

		it('keeps explicit links and appends one localized group with paths for duplicate titles', async () => {
			const sidebar: Sidebar = [
				group('Manual', [link('Previous menu label', '/manual/ja/old-custom-slug/')]),
				link('Overview', '/manual/ja/'),
			];
			astro.getFileChanges.mockResolvedValue({
				changeFor: () => undefined,
				deleted: [
					{
						id: 'old-ja',
						locale: 'ja',
						path: 'ja/guides/deep/old.md',
						directory: 'guides/deep/',
						href: '/manual/ja/diff/deleted/old-ja/',
						sourcePath: 'src/content/docs/ja/guides/deep/old.md',
						title: '旧セットアップ',
					},
					deletedEnglishPage,
					{
						id: 'api-ja',
						locale: 'ja',
						path: 'ja/api/old.md',
						directory: 'api/',
						href: '/manual/ja/diff/deleted/api-ja/',
						sourcePath: 'src/content/docs/ja/api/old.md',
						title: '旧セットアップ',
					},
				],
			});

			await request(sidebar, { path: '/manual/ja/diff/deleted/old-ja/', locale: 'ja', lang: 'ja' });

			expect(sidebar).toEqual([
				group('Manual', [link('Previous menu label', '/manual/ja/old-custom-slug/')]),
				link('Overview', '/manual/ja/'),
				group('削除されたページ', [
					{
						...link('旧セットアップ', '/manual/ja/diff/deleted/old-ja/', {
							'aria-label': '旧セットアップ guides/deep/ (削除)',
							'data-starlight-diff': 'deleted',
						}),
						badge: { text: 'guides/deep/', class: 'starlight-diff-directory', variant: 'default' },
						isCurrent: true,
					},
					{
						...link('旧セットアップ', '/manual/ja/diff/deleted/api-ja/', {
							'aria-label': '旧セットアップ api/ (削除)',
							'data-starlight-diff': 'deleted',
						}),
						badge: { text: 'api/', class: 'starlight-diff-directory', variant: 'default' },
					},
				]),
			]);
		});

		it('uses the displayed fallback source for a live link and the original path for an untitled archive', async () => {
			const sidebar: Sidebar = [link('Live shortcut', '/manual/en/old/')];
			currentRoutes({ href: '/manual/en/old/', filePath: 'src/content/docs/ja/old.md' });
			const changes = new Map<string, 'modified'>([['src/content/docs/ja/old.md', 'modified']]);
			astro.getFileChanges.mockResolvedValue({
				changeFor: (source) => changes.get(source),
				deleted: [deletedEnglishPage],
			});

			await request(sidebar, { locale: 'en' });

			expect(sidebar).toEqual([
				link('Live shortcut', '/manual/en/old/', {
					'data-starlight-diff': 'modified',
					'data-starlight-diff-label': 'Live shortcut (Modified)',
				}),
				group('Deleted pages', [
					{
						...link('en/old.md', '/manual/en/diff/deleted/old-en/', {
							'aria-label': 'en/old.md ./ (Deleted)',
							'data-starlight-diff': 'deleted',
						}),
						badge: { text: './', class: 'starlight-diff-directory', variant: 'default' },
					},
				]),
			]);
		});
	});
});
