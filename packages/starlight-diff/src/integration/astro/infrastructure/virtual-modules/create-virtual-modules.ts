import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import type { ComparisonResult, SourceOptions } from '../../../../features/comparison/api';
import type { ToggleConfig } from '../../../../features/display-mode/api';

const markdownModuleId = 'virtual:starlight-diff/markdown-content';
const documentsModuleId = 'virtual:starlight-diff/documents';
const readerModuleId = 'virtual:starlight-diff/document-reader';
const routesModuleId = 'virtual:starlight-diff/starlight-routing';
const configModuleId = 'virtual:starlight-diff/config';
const originalComponentsModuleId = 'virtual:starlight-diff/original-components';
export const clientModuleId = 'virtual:starlight-diff/client';

function serializeDevelopmentValue(value: string | SourceOptions) {
	return JSON.stringify(value)
		.replaceAll('<', '\\u003C')
		.replaceAll('>', '\\u003E')
		.replaceAll('&', '\\u0026')
		.replaceAll('\u2028', '\\u2028')
		.replaceAll('\u2029', '\\u2029');
}

interface ModuleOptions {
	browserConfig: Extract<ToggleConfig, { comparisonEnabled: true }>;
	components: { Header: string; ThemeSelect: string; MarkdownContent: string };
	baseBranch: string;
	selection: SourceOptions;
	isDev: boolean;
	getConfig(): AstroConfig;
	getBuildResult(): ComparisonResult;
}

function starlightRoutingModule(
	{ build, root, srcDir }: Pick<AstroConfig, 'build' | 'root' | 'srcDir'>,
	selection: SourceOptions,
) {
	// Starlight's public middleware API only exposes the current page's route.
	const entry = import.meta.resolve('@astrojs/starlight/route-data');
	const modulePath = (file: string) => JSON.stringify(fileURLToPath(new URL(file, entry)));
	const astroContent = fileURLToPath(
		new URL('dist/content/utils.js', import.meta.resolve('astro/package.json')),
	);
	return `import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getContentEntryIdAndSlug } from ${JSON.stringify(astroContent)};
import { routes as starlightRoutes } from ${modulePath('utils/routing/index.js')};
export { slugToLocaleData } from ${modulePath('utils/slugs.js')};
import { slugToPathname } from ${modulePath('utils/slugs.js')};
import { formatPath } from ${modulePath('utils/format-path.js')};
export const fileOutput = ${build.format === 'file'};
const contentDir = new URL(${JSON.stringify(root.href)});
const projectRoot = fileURLToPath(contentDir);
const sourceRoot = fileURLToPath(new URL(${JSON.stringify(srcDir.href)}));
const docsPath = ${JSON.stringify(selection.docsDir)} === undefined
	? join(sourceRoot, 'content', 'docs')
	: isAbsolute(${JSON.stringify(selection.docsDir)}) ? resolve(${JSON.stringify(selection.docsDir)}) : resolve(projectRoot, ${JSON.stringify(selection.docsDir)});
export function sourcePathToDocsRelative(path) {
	return relative(docsPath, resolve(projectRoot, path)).split(sep).join('/');
}
export function defaultEntryId(path) {
	const entry = new URL('./' + path.split('/').map(encodeURIComponent).join('/'), contentDir);
	return getContentEntryIdAndSlug({ entry, contentDir, collection: '' }).slug;
}
export function routeHref(id) {
	const pathname = slugToPathname(id);
	// Astro adds an output extension even when the slug already ends in .html.
	if (fileOutput && pathname.endsWith('.html/')) {
		return formatPath(pathname.slice(0, -1) + '.html');
	}
	return formatPath(pathname);
}
export const routes = starlightRoutes.map(({ id, entry }) => ({
	href: routeHref(id),
	filePath: entry.filePath,
}));`;
}

function developmentModule(options: ModuleOptions) {
	const { root, srcDir } = options.getConfig();
	const comparison = fileURLToPath(
		new URL('../../../../features/comparison/api/index.ts', import.meta.url),
	);
	const requestReader = fileURLToPath(new URL('../../runtime/per-request.ts', import.meta.url));
	const branch = serializeDevelopmentValue(options.baseBranch);
	const selection = serializeDevelopmentValue(options.selection);
	return `import { compareDocuments } from ${JSON.stringify(comparison)};
import { perRequest } from ${JSON.stringify(requestReader)};
const project = { root: new URL(${JSON.stringify(root.href)}), srcDir: new URL(${JSON.stringify(srcDir.href)}) };
export default perRequest(() => compareDocuments(project, ${branch}, ${selection}));`;
}

function browserEntry() {
	const controller = fileURLToPath(
		new URL('../../../../features/display-mode/api/index.ts', import.meta.url),
	);
	return `import { initializeToggleController } from ${JSON.stringify(controller)};
import config from ${JSON.stringify(configModuleId)};
initializeToggleController(config);`;
}

export function createVirtualModules(options?: ModuleOptions) {
	const modules = new Map<string, () => string>();
	const config: ToggleConfig = options?.browserConfig ?? { comparisonEnabled: false };
	modules.set(`\0${configModuleId}`, () => `export default ${JSON.stringify(config)};`);
	const routeData = fileURLToPath(new URL('../route-data.ts', import.meta.url));
	modules.set(
		'\0virtual:starlight-diff/body-route',
		() => `import { getStarlightRoute } from ${JSON.stringify(routeData)};
export function getBodyRoute(locals) { const route = getStarlightRoute(locals); return route && { entry: route.entry, hasContent: Boolean(route.Content) }; }`,
	);
	modules.set(
		'\0virtual:starlight-diff/display-route',
		() => `import { getStarlightRoute } from ${JSON.stringify(routeData)};
export function getDisplayRoute(locals) { const route = getStarlightRoute(locals); return route && { entry: route.entry, hasContent: Boolean(route.Content) }; }`,
	);
	if (options) {
		const { components } = options;
		modules.set(`\0${clientModuleId}`, browserEntry);
		modules.set(
			`\0${markdownModuleId}`,
			() => `export { default } from ${JSON.stringify(components.MarkdownContent)};`,
		);
		modules.set(
			`\0${originalComponentsModuleId}`,
			() =>
				`export { default as Header } from ${JSON.stringify(components.Header)};
export { default as ThemeSelect } from ${JSON.stringify(components.ThemeSelect)};`,
		);
		modules.set(`\0${documentsModuleId}`, () => {
			if (options.isDev) return developmentModule(options);
			const restoration = fileURLToPath(new URL('./restore-document.ts', import.meta.url));
			return `import { restoreDocument } from ${JSON.stringify(restoration)};
const changes = ${JSON.stringify(options.getBuildResult())};
changes.documents = changes.documents.map(restoreDocument);
export default () => changes;`;
		});
		modules.set(`\0${routesModuleId}`, () =>
			starlightRoutingModule(options.getConfig(), options.selection),
		);
		modules.set(`\0${readerModuleId}`, () => {
			const documentReader = fileURLToPath(
				new URL('../../runtime/create-document-reader.ts', import.meta.url),
			);
			const comparisonReader = fileURLToPath(
				new URL('../../runtime/per-request.ts', import.meta.url),
			);
			const read = options.isDev
				? 'const read = perRequest(async locals => createDocumentReader(await comparison(locals), routing));'
				: 'const reader = createDocumentReader(comparison(), routing); const read = () => reader;';
			return `import { createDocumentReader } from ${JSON.stringify(documentReader)};
${options.isDev ? `import { perRequest } from ${JSON.stringify(comparisonReader)};` : ''}
import * as routing from ${JSON.stringify(routesModuleId)};
import comparison from "${documentsModuleId}";
${read}
export default async locals => read(locals);
export const getDocument = async (path, locals) => (await read(locals)).documentFor(path);
export const getDeletedPage = async (id, locale, locals) => (await read(locals)).getDeletedPage(id, locale);`;
		});
	}
	return {
		name: 'starlight-diff-config',
		resolveId(id: string) {
			const resolved = `\0${id}`;
			if (modules.has(resolved)) return resolved;
		},
		load(id: string) {
			return modules.get(id)?.();
		},
	};
}
