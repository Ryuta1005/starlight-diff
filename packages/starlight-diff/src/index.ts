import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StarlightPlugin } from '@astrojs/starlight/types';
import type { AstroConfig } from 'astro';
import { prepareDiffs } from './prepare-diffs.js';

const markdownModuleId = 'virtual:starlight-diff/markdown-content';
const diffsModuleId = 'virtual:starlight-diff/diffs';

export interface StarlightDiffConfig {
	baseBranch?: string;
}

export default function starlightDiff({ baseBranch }: StarlightDiffConfig): StarlightPlugin {
	return {
		name: 'starlight-diff',
		hooks: {
			'config:setup'({ config, updateConfig, addIntegration, astroConfig, logger }) {
				logger.info('Plugin loaded.');
				if (baseBranch === undefined) return;
				let finalConfig: AstroConfig;
				let sourceDiffs: Awaited<ReturnType<typeof prepareDiffs>> = {};
				let isDev = false;
				const wrapper =
					config.components?.MarkdownContent ??
					'@astrojs/starlight/components/MarkdownContent.astro';
				const wrapperImport = wrapper.startsWith('.')
					? resolve(fileURLToPath(astroConfig.root), wrapper)
					: wrapper;

				addIntegration({
					name: 'starlight-diff-config',
					hooks: {
						'astro:config:setup'({ command, updateConfig: updateAstroConfig }) {
							isDev = command === 'dev';
							updateAstroConfig({
								vite: {
									plugins: [
										{
											name: 'starlight-diff-config',
											resolveId(id) {
												if (id === diffsModuleId || id === markdownModuleId) return `\0${id}`;
											},
											load(id) {
												if (id === `\0${markdownModuleId}`)
													return `export { default } from ${JSON.stringify(wrapperImport)};`;
												if (id !== `\0${diffsModuleId}`) return;
												if (!isDev) return `export default ${JSON.stringify(sourceDiffs)};`;
												const modulePath = fileURLToPath(
													new URL('./prepare-diffs.ts', import.meta.url),
												);
												return `import { prepareDiffs } from ${JSON.stringify(modulePath)};
const project = { root: new URL(${JSON.stringify(finalConfig.root.href)}), srcDir: new URL(${JSON.stringify(finalConfig.srcDir.href)}) };
export default async sourcePath => (await prepareDiffs(project, ${JSON.stringify(baseBranch)}, sourcePath))[sourcePath];`;
											},
										},
									],
								},
							});
						},
						'astro:config:done'({ config }) {
							finalConfig = config;
						},
						async 'astro:build:start'() {
							sourceDiffs = await prepareDiffs(finalConfig, baseBranch);
						},
					},
				});

				updateConfig({
					components: {
						...config.components,
						MarkdownContent: fileURLToPath(
							new URL('./components/MarkdownContent.astro', import.meta.url),
						),
					},
				});
			},
		},
	};
}
