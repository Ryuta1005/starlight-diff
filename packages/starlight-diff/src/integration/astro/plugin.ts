import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HookParameters, StarlightPlugin } from '@astrojs/starlight/types';
import type { AstroConfig } from 'astro';
import { markdownContentEntrypoint } from '../../features/body-diff/api';
import {
	type ComparisonResult,
	compareDocuments,
	resolveDocsPath,
} from '../../features/comparison/api';
import { deletedPageEntrypoint } from '../../features/deleted-pages/api';
import type { ToggleConfig } from '../../features/display-mode/api';
import { getDisplayModeEntrypoints, storageKeyForBase } from '../../features/display-mode/api';
import { sidebarMiddlewareEntrypoint, sidebarStylesheet } from '../../features/sidebar/api';
import { sourcePositions } from './infrastructure/markdown-plugin';
import {
	clientModuleId,
	createVirtualModules,
} from './infrastructure/virtual-modules/create-virtual-modules';

export interface StarlightDiffConfig {
	baseBranch?: string;
	docsDir?: string;
	docsPattern?: string | string[];
	defaultVisible?: boolean;
}

// Apply the saved mode before the browser paints the first page.
function initialDisplayScript(config: Extract<ToggleConfig, { comparisonEnabled: true }>) {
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

	function setup({
		config,
		updateConfig,
		addIntegration,
		addRouteMiddleware,
		astroConfig,
		logger,
	}: HookParameters<'config:setup'>) {
		logger.info('Plugin loaded.');
		if (baseBranch === undefined) {
			// A manually placed DiffToggle still imports the disabled configuration.
			addIntegration({
				name: 'starlight-diff-config',
				hooks: {
					'astro:config:setup'({ updateConfig }) {
						updateConfig({ vite: { plugins: [createVirtualModules()] } });
					},
				},
			});
			return;
		}

		const browserConfig: ToggleConfig = {
			comparisonEnabled: true,
			defaultVisible,
			storageKey: storageKeyForBase(astroConfig.base),
		};
		const original = config.components;
		function originalComponent(name: 'Header' | 'ThemeSelect' | 'MarkdownContent') {
			const component = original?.[name] ?? `@astrojs/starlight/components/${name}.astro`;
			return component.startsWith('.')
				? resolve(fileURLToPath(astroConfig.root), component)
				: component;
		}
		const components = {
			Header: originalComponent('Header'),
			ThemeSelect: originalComponent('ThemeSelect'),
			MarkdownContent: originalComponent('MarkdownContent'),
		};

		const { name, options } = astroConfig.markdown.processor;
		if (
			name === 'satteri' &&
			options &&
			typeof options === 'object' &&
			'hastPlugins' in options &&
			Array.isArray(options.hastPlugins)
		) {
			options.hastPlugins.unshift(sourcePositions(resolveDocsPath(astroConfig, selection.docsDir)));
		}
		const registerSidebar = typeof addRouteMiddleware === 'function';
		if (registerSidebar) addRouteMiddleware({ entrypoint: sidebarMiddlewareEntrypoint });

		// Astro supplies its final project settings after Vite registers the virtual modules.
		let finalConfig: AstroConfig;
		let result: ComparisonResult = { documents: [], documentChangeStatuses: [] };
		addIntegration({
			name: 'starlight-diff-config',
			hooks: {
				'astro:config:setup'({ command, injectRoute, injectScript, updateConfig }) {
					const isDev = command === 'dev';
					if (registerSidebar)
						injectRoute({
							pattern: '/[...locale]/diff/deleted/[id]',
							entrypoint: deletedPageEntrypoint,
							prerender: !isDev,
						});
					injectScript('head-inline', initialDisplayScript(browserConfig));
					injectScript('page', `import ${JSON.stringify(clientModuleId)};`);
					const modules = createVirtualModules({
						browserConfig,
						components,
						baseBranch,
						selection,
						isDev,
						getConfig: () => finalConfig,
						getBuildResult: () => result,
					});
					updateConfig({ vite: { plugins: [modules] } });
				},
				'astro:config:done'({ config }) {
					finalConfig = config;
				},
				async 'astro:build:start'() {
					result = await compareDocuments(finalConfig, baseBranch, selection);
				},
			},
		});

		updateConfig({
			customCss: [...(config.customCss ?? []), sidebarStylesheet],
			components: {
				...original,
				Header: fileURLToPath(getDisplayModeEntrypoints().header),
				ThemeSelect: fileURLToPath(getDisplayModeEntrypoints().themeSelect),
				MarkdownContent: markdownContentEntrypoint,
			},
		});
	}

	return { name: 'starlight-diff', hooks: { 'config:setup': setup } };
}
