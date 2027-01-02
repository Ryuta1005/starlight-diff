import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

const labels = new Map([
	['design', '設計書'],
	['design/overall', '全体設計'],
	['design/features', 'Feature 別設計'],
	['design/features/bodyDiff', '本文差分'],
	['design/features/comparison', '比較'],
	['design/features/deletedPages', '削除ページ'],
	['design/features/displayMode', '表示切替'],
	['design/features/sidebar', 'サイドバー'],
	['design/adr', 'ADR'],
]);

function localizeDesignGroups(entries: StarlightRouteData['sidebar'], parent = '') {
	for (const entry of entries) {
		if (entry.type !== 'group') continue;
		const path = parent ? `${parent}/${entry.label}` : entry.label;
		const label = labels.get(path);
		if (label === undefined) continue;
		entry.label = label;
		localizeDesignGroups(entry.entries, path);
	}
}

export const onRequest = defineRouteMiddleware(({ locals }) => {
	const { locale, sidebar } = locals.starlightRoute;
	if (locale !== 'ja') return;
	for (const entry of sidebar) {
		if (entry.type === 'group' && entry.label === 'developer') {
			localizeDesignGroups(entry.entries);
			return;
		}
	}
});
