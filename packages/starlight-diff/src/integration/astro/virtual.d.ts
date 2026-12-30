declare module 'virtual:starlight-diff/diffs' {
	type Comparison = import('../../comparison/api').FileChanges;
	export default function comparison(locals: object): Comparison | Promise<Comparison>;
}

declare module 'virtual:starlight-diff/markdown-content' {
	export { default } from '@astrojs/starlight/components/MarkdownContent.astro';
}

declare module 'virtual:starlight-diff/file-changes' {
	type CurrentChangeKind = Exclude<import('../../comparison/api').ChangeKind, 'deleted'>;
	type FileChanges = {
		changeFor(sourcePath: string): CurrentChangeKind | undefined;
		deleted: import('../../deleted-pages/api').DeletedDocument[];
	};
	export default function getFileChanges(locals?: object): Promise<FileChanges>;
	export function getDeletedPage(
		id: string | undefined,
		locale: string | undefined,
		locals: object,
	): Promise<import('../../deleted-pages/api').DeletedPage | undefined>;
}

declare module 'virtual:starlight-diff/config' {
	const config: import('../../display-mode/api').ToggleConfig;
	export default config;
}

declare module 'virtual:starlight-diff/original-components' {
	export const Header: typeof import('@astrojs/starlight/components/Header.astro').default;
	export const ThemeSelect: typeof import('@astrojs/starlight/components/ThemeSelect.astro').default;
}

declare module 'virtual:starlight-diff/starlight-routing' {
	export const fileOutput: boolean;
	export const routes: readonly {
		href: string;
		filePath?: string;
	}[];
	export function defaultEntryId(path: string): string;
	export function slugToLocaleData(id: string): { locale?: string };
	export function routeHref(id: string): string;
}

declare namespace App {
	interface Locals {
		starlightDiffDeletedPage?: true;
	}
}
