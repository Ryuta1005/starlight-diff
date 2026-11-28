import { describe, expect, it, vi } from 'vitest';
import starlightDiff from './index.js';

const makeContext = (components: Record<string, string> = {}) => {
	const plugins: unknown[] = [];
	const updateConfig = vi.fn();
	const addIntegration = vi.fn();
	const logger = { info: vi.fn() };
	const plugin = starlightDiff({ message: '差分メッセージ' });
	plugin.hooks['config:setup']?.({
		config: { components },
		updateConfig,
		addIntegration,
		astroConfig: { vite: { plugins } },
		logger,
	} as never);
	return { plugins, updateConfig, logger, addIntegration };
};

describe('starlightDiff', () => {
	it('adds PageTitle and preserves existing component overrides', () => {
		const { updateConfig } = makeContext({ Footer: '/site/Footer.astro', PageTitle: '/site/PageTitle.astro' });
		const update = updateConfig.mock.calls[0][0];
		expect(update.components.Footer).toBe('/site/Footer.astro');
		expect(update.components.PageTitle).toMatch(/packages\/starlight-diff\/src\/components\/PageTitle\.astro$/);
	});

	it('registers a Vite virtual module containing the configured message', () => {
		const { addIntegration } = makeContext();
		const integration = addIntegration.mock.calls[0][0] as {
			hooks: { 'astro:config:setup': (context: { updateConfig: (config: unknown) => void }) => void };
		};
		const astroPlugins: Array<{
			resolveId(id: string): string | undefined;
			load(id: string): string | undefined;
		}> = [];
		integration.hooks['astro:config:setup']({ updateConfig: (config) => astroPlugins.push(...(config as { vite: { plugins: typeof astroPlugins } }).vite.plugins) });
		const plugin = astroPlugins[0];
		const resolved = plugin.resolveId('virtual:starlight-diff/config');
		expect(resolved).toBe('\0virtual:starlight-diff/config');
		expect(plugin.load(resolved!)).toBe('export default "差分メッセージ";');
	});

	it('logs when initialized by Starlight', () => {
		const { logger } = makeContext();
		expect(logger.info).toHaveBeenCalledWith('Plugin loaded.');
	});
});
