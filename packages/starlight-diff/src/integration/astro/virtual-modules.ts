import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import type { SourceOptions } from '../../comparison/prepare-diffs';
import type { ToggleConfig } from '../../display-mode/toggle-controller';
import type { compareDocuments } from './compare-documents';

const markdownModuleId = 'virtual:starlight-diff/markdown-content';
const diffsModuleId = 'virtual:starlight-diff/diffs';
const filesModuleId = 'virtual:starlight-diff/file-changes';
const routesModuleId = 'virtual:starlight-diff/starlight-routing';
const configModuleId = 'virtual:starlight-diff/config';
const originalComponentsModuleId = 'virtual:starlight-diff/original-components';
export const clientModuleId = 'virtual:starlight-diff/client';

export type ComparisonResult = Awaited<ReturnType<typeof compareDocuments>>;

function serializeDevelopmentValue(value: unknown) {
	return JSON.stringify(value)
		.replaceAll('<', '\\u003C')
		.replaceAll('>', '\\u003E')
		.replaceAll('&', '\\u0026')
		.replaceAll('\u2028', '\\u2028')
		.replaceAll('\u2029', '\\u2029');
}

interface ModuleOptions {
	browserConfig: ToggleConfig;
	components: { Header: string; ThemeSelect: string; MarkdownContent: string };
	baseBranch?: string;
	selection: SourceOptions;
	isDev: boolean;
	getConfig(): AstroConfig;
	getBuildResult(): ComparisonResult;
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
	const controller = fileURLToPath(
		new URL('../../display-mode/toggle-controller.ts', import.meta.url),
	);
	return `import { initializeToggleController } from ${JSON.stringify(controller)};
import config from ${JSON.stringify(configModuleId)};
initializeToggleController(config);`;
}

export function createVirtualModules(options: ModuleOptions) {
	const { browserConfig, components } = options;
	const ids = new Set([configModuleId]);
	if (browserConfig.comparisonEnabled) {
		for (const id of [
			markdownModuleId,
			diffsModuleId,
			filesModuleId,
			routesModuleId,
			originalComponentsModuleId,
			clientModuleId,
		])
			ids.add(id);
	}
	return {
		name: 'starlight-diff-config',
		resolveId(id: string) {
			if (ids.has(id)) return `\0${id}`;
		},
		load(id: string) {
			switch (id) {
				case `\0${configModuleId}`:
					return `export default ${JSON.stringify(browserConfig)};`;
				case `\0${clientModuleId}`:
					return browserEntry();
				case `\0${markdownModuleId}`:
					return `export { default } from ${JSON.stringify(components.MarkdownContent)};`;
				case `\0${originalComponentsModuleId}`:
					return `export { default as Header } from ${JSON.stringify(components.Header)};
export { default as ThemeSelect } from ${JSON.stringify(components.ThemeSelect)};`;
				case `\0${diffsModuleId}`:
					if (options.isDev) return developmentModule(options);
					return `const changes = ${JSON.stringify(options.getBuildResult())};
export default () => changes;`;
				case `\0${routesModuleId}`:
					return starlightRoutingModule(options.getConfig());
				case `\0${filesModuleId}`: {
					const fileChanges = fileURLToPath(
						new URL('../../deleted-pages/archived-documents.ts', import.meta.url),
					);
					const header = `import { createFileChangesReader } from ${JSON.stringify(fileChanges)};
import * as routing from ${JSON.stringify(routesModuleId)};
`;
					const read = options.isDev
						? 'async function read(locals) { return createFileChangesReader(await comparison(locals), routing); }'
						: 'const reader = createFileChangesReader(comparison(), routing); const read = () => reader;';
					return `${header}import comparison from "${diffsModuleId}";
${read}
export default async locals => (await read(locals)).files;
export const getDeletedPage = async (id, locale, locals) => (await read(locals)).getDeletedPage(id, locale);`;
				}
			}
		},
	};
}
