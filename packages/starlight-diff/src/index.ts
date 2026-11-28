import type { StarlightPlugin } from '@astrojs/starlight/types';
import { fileURLToPath } from 'node:url';

export interface StarlightDiffConfig {
	message: string;
}

export default function starlightDiff({ message }: StarlightDiffConfig): StarlightPlugin {
	return {
		name: 'starlight-diff',
		hooks: {
			'config:setup'({ config, updateConfig, addIntegration, logger }) {
				logger.info('Plugin loaded.');
				const virtualModuleId = 'virtual:starlight-diff/config';
				const resolvedVirtualModuleId = `\0${virtualModuleId}`;
				const componentPath = fileURLToPath(new URL('./components/PageTitle.astro', import.meta.url));

				addIntegration({
					name: 'starlight-diff-config',
					hooks: {
						'astro:config:setup'({ updateConfig: updateAstroConfig }) {
							updateAstroConfig({
								vite: {
									plugins: [{
										name: 'starlight-diff-config',
										resolveId(id) {
											if (id === virtualModuleId) return resolvedVirtualModuleId;
										},
										load(id) {
											if (id === resolvedVirtualModuleId) return `export default ${JSON.stringify(message)};`;
										},
									}],
								},
							});
						},
					},
				});

				updateConfig({
					components: {
						...config.components,
						PageTitle: componentPath,
						Hero: fileURLToPath(new URL('./components/Hero.astro', import.meta.url)),
					},
				});
			},
		},
	};
}
