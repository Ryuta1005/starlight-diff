import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StarlightPlugin } from '@astrojs/starlight/types';
import type { AstroConfig } from 'astro';
import { resolveDocsPath } from '../../comparison/document-source-path';
import type { ToggleConfig } from '../../display-mode/toggle-controller';
import { storageKeyForBase } from '../../display-mode/toggle-state';
import { compareDocuments } from './compare-documents';
import { sourcePositions } from './markdown-plugin';
import { type ComparisonResult, clientModuleId, createVirtualModules } from './virtual-modules';

export interface StarlightDiffConfig {
	baseBranch?: string;
	docsDir?: string;
	docsPattern?: string | string[];
	defaultVisible?: boolean;
}

function resolveComponent(root: URL, component: string): string {
	return component.startsWith('.') ? resolve(fileURLToPath(root), component) : component;
}

const starlight = new URL('../../', import.meta.url);

function starlightFile(path: string) {
	return fileURLToPath(new URL(path, starlight));
}

// Apply the saved mode before the browser paints the first page.
function initialDisplayScript(config: ToggleConfig) {
	return `(() => {
  const config = ${JSON.stringify(config)};
  let visible = config.defaultVisible;
  try {
   const saved = localStorage.getItem(config.storageKey);
   if (saved === 'on') visible = true;
   else if (saved === 'off') visible = false;
  } catch {}
  document.documentElement.dataset.starlightDiff = visible ? 'on' : 'off';
 })();`;
}

function sourceSelection({ docsDir, docsPattern }: StarlightDiffConfig) {
	if (docsDir !== undefined && typeof docsDir !== 'string')
		throw new TypeError('Invalid docsDir: expected a string');
	const patterns = typeof docsPattern === 'string' ? [docsPattern] : docsPattern;
	if (
		patterns !== undefined &&
		(!Array.isArray(patterns) || patterns.some((pattern) => typeof pattern !== 'string'))
	)
		throw new TypeError('Invalid docsPattern: expected a string or an array of strings');
	return { docsDir, docsPattern: patterns };
}

export default function starlightDiff(options: StarlightDiffConfig): StarlightPlugin {
	const { baseBranch, defaultVisible = true } = options;
	const selection = sourceSelection(options);
	if (typeof defaultVisible !== 'boolean')
		throw new TypeError('Invalid defaultVisible: expected a boolean');
	const comparisonEnabled = baseBranch !== undefined;
	return {
		name: 'starlight-diff',
		hooks: {
			'config:setup'({
				config,
				updateConfig,
				addIntegration,
				addRouteMiddleware,
				astroConfig,
				logger,
			}) {
				logger.info('Plugin loaded.');

				const browserConfig: ToggleConfig = comparisonEnabled
					? { comparisonEnabled, defaultVisible, storageKey: storageKeyForBase(astroConfig.base) }
					: { comparisonEnabled };
				const original = config.components;
				const components = {
					Header: resolveComponent(
						astroConfig.root,
						original?.Header ?? '@astrojs/starlight/components/Header.astro',
					),
					ThemeSelect: resolveComponent(
						astroConfig.root,
						original?.ThemeSelect ?? '@astrojs/starlight/components/ThemeSelect.astro',
					),
					MarkdownContent: resolveComponent(
						astroConfig.root,
						original?.MarkdownContent ?? '@astrojs/starlight/components/MarkdownContent.astro',
					),
				};
				const processor = astroConfig.markdown.processor;
				if (comparisonEnabled && processor.name === 'satteri') {
					const options = processor.options;
					if (
						options &&
						typeof options === 'object' &&
						'hastPlugins' in options &&
						Array.isArray(options.hastPlugins)
					) {
						options.hastPlugins.unshift(
							sourcePositions(resolveDocsPath(astroConfig, selection.docsDir)),
						);
					}
				}
				const registerSidebar = comparisonEnabled && typeof addRouteMiddleware === 'function';
				if (registerSidebar)
					addRouteMiddleware({ entrypoint: starlightFile('sidebar/sidebar.ts') });

				// Astro supplies its final project settings after Vite registers the virtual modules.
				let finalConfig: AstroConfig;
				let result: ComparisonResult = {
					diffs: {},
					deleted: [],
				};
				addIntegration({
					name: 'starlight-diff-config',
					hooks: {
						'astro:config:setup'({
							command,
							injectRoute,
							injectScript,
							updateConfig: updateAstroConfig,
						}) {
							const isDev = command === 'dev';
							if (registerSidebar)
								injectRoute({
									pattern: '/[...locale]/diff/deleted/[id]',
									entrypoint: new URL('../../deleted-pages/DeletedPage.astro', import.meta.url),
									prerender: !isDev,
								});
							if (comparisonEnabled) {
								injectScript('head-inline', initialDisplayScript(browserConfig));
								injectScript('page', `import ${JSON.stringify(clientModuleId)};`);
							}
							const modules = createVirtualModules({
								browserConfig,
								components,
								baseBranch,
								selection,
								isDev,
								getConfig: () => finalConfig,
								getBuildResult: () => result,
							});
							updateAstroConfig({ vite: { plugins: [modules] } });
						},
						'astro:config:done'({ config }) {
							finalConfig = config;
						},
						async 'astro:build:start'() {
							if (baseBranch !== undefined)
								result = await compareDocuments(finalConfig, baseBranch, selection);
						},
					},
				});

				if (comparisonEnabled)
					updateConfig({
						customCss: [...(config.customCss ?? []), starlightFile('sidebar/sidebar-diff.css')],
						components: {
							...original,
							Header: starlightFile('display-mode/Header.astro'),
							ThemeSelect: starlightFile('display-mode/ThemeSelect.astro'),
							MarkdownContent: starlightFile(
								'presentation/starlight/components/MarkdownContent.astro',
							),
						},
					});
			},
		},
	};
}
