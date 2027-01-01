declare module 'virtual:starlight-diff/markdown-content' {
	export { default } from '@astrojs/starlight/components/MarkdownContent.astro';
}

declare module 'virtual:starlight-diff/document-reader' {
	type Reader = ReturnType<
		typeof import('../../runtime/create-document-reader').createDocumentReader
	>;
	type DocumentReader = Pick<Reader, 'changeFor' | 'deleted'>;
	export default function getDocumentReader(locals?: object): Promise<DocumentReader>;
	export function getDocument(
		path: string,
		locals?: object,
	): Promise<import('../../../../domain/document/api').Document | undefined>;
	export function getDeletedPage(
		id: string | undefined,
		locale: string | undefined,
		locals: object,
	): Promise<ReturnType<Reader['getDeletedPage']>>;
}

declare module 'virtual:starlight-diff/config' {
	const config: import('../../../../features/display-mode/api').ToggleConfig;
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
	export function sourcePathToDocsRelative(path: string): string;
}

declare namespace App {
	interface Locals {
		starlightDiffDeletedPage?: true;
	}
}
