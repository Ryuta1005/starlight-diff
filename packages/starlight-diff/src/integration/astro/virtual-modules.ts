import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import type { FileChanges, SourceOptions } from '../../comparison/api';
import type { ToggleConfig } from '../../display-mode/api';

const markdownModuleId = 'virtual:starlight-diff/markdown-content';
const diffsModuleId = 'virtual:starlight-diff/diffs';
const filesModuleId = 'virtual:starlight-diff/file-changes';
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
	getBuildResult(): FileChanges;
}

function starlightRoutingModule({ build, root }: Pick<AstroConfig, 'build' | 'root'>) {
	// Starlight's public middleware API only exposes the current page's route.
	const entry = import.meta.resolve('@astrojs/starlight/route-data');
	const modulePath = (file: string) => JSON.stringify(fileURLToPath(new URL(file, entry)));
	const astroContent = fileURLToPath(
		new URL('dist/content/utils.js', import.meta.resolve('astro/package.json')),
	);
	return `import { getContentEntryIdAndSlug } from ${JSON.stringify(astroContent)};
import { routes as starlightRoutes } from ${modulePath('utils/routing/index.js')};
export { slugToLocaleData } from ${modulePath('utils/slugs.js')};
import { slugToPathname } from ${modulePath('utils/slugs.js')};
import { formatPath } from ${modulePath('utils/format-path.js')};
export const fileOutput = ${build.format === 'file'};
const contentDir = new URL(${JSON.stringify(root.href)});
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
	const comparison = fileURLToPath(new URL('./compare-documents.ts', import.meta.url));
	const branch = serializeDevelopmentValue(options.baseBranch);
	const selection = serializeDevelopmentValue(options.selection);
	return `import { compareDocuments, perRequest } from ${JSON.stringify(comparison)};
const project = { root: new URL(${JSON.stringify(root.href)}), srcDir: new URL(${JSON.stringify(srcDir.href)}) };
export default perRequest(() => compareDocuments(project, ${branch}, ${selection}));`;
}

function browserEntry() {
	const controller = fileURLToPath(new URL('../../display-mode/api/index.ts', import.meta.url));
	return `import { initializeToggleController } from ${JSON.stringify(controller)};
import config from ${JSON.stringify(configModuleId)};
initializeToggleController(config);`;
}

export function createVirtualModules(options?: ModuleOptions) {
	const modules = new Map<string, () => string>();
	const config: ToggleConfig = options?.browserConfig ?? { comparisonEnabled: false };
	modules.set(`\0${configModuleId}`, () => `export default ${JSON.stringify(config)};`);
	const routeData = fileURLToPath(new URL('./route-data.ts', import.meta.url));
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
		modules.set(`\0${diffsModuleId}`, () => {
			if (options.isDev) return developmentModule(options);
			return `const changes = ${JSON.stringify(options.getBuildResult())};
export default () => changes;`;
		});
		modules.set(`\0${routesModuleId}`, () => starlightRoutingModule(options.getConfig()));
		modules.set(`\0${filesModuleId}`, () => {
			const fileChanges = fileURLToPath(
				new URL('../../deleted-pages/api/index.ts', import.meta.url),
			);
			const read = options.isDev
				? 'async function read(locals) { const changes = await comparison(locals); return createReader(changes, routing); }'
				: 'const reader = createReader(comparison(), routing); const read = () => reader;';
			return `import { createDeletedPages } from ${JSON.stringify(fileChanges)};
import * as routing from ${JSON.stringify(routesModuleId)};
import comparison from "${diffsModuleId}";
function createReader(changes, resolver) {
  const deletedPages = createDeletedPages(changes.deleted, resolver);
  return {
    changeFor(sourcePath) {
      const change = changes.diffs[sourcePath];
      if (!change) return;
      return change === 'new-page' ? 'added' : 'modified';
    },
    deleted: deletedPages.deleted,
    getDeletedPage: deletedPages.getDeletedPage,
  };
}
${read}
export default async locals => read(locals);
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
