import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { devNull } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test as base } from '@playwright/test';
import { dev as astroDev, preview as astroPreview } from 'astro';

const run = promisify(execFile);
const workspace = fileURLToPath(new URL('../../../', import.meta.url));
const docs = join(workspace, 'docs');
const nodeModules = join(workspace, 'node_modules');
const astroCli = join(nodeModules, 'astro/bin/astro.mjs');
const defaultBase = 'diff-base';
// Vite ignores test-results when watching for content edits.
const fixtureDir = join(workspace, '.starlight-diff-tests');

type Prepare = (siteRoot: string) => Promise<void>;

interface DiffFixtureOptions {
	sitePath?: string;
	base?: string;
	baseBranch?: string | null;
	defaultVisible?: unknown;
	language?: 'ja' | 'en' | 'ja-en';
	componentOverrides?: Partial<Record<'Header' | 'ThemeSelect', string>>;
	clientRouter?: boolean;
}

async function createDiffFixture(
	prepare?: Prepare,
	{
		sitePath = 'docs',
		base,
		baseBranch,
		defaultVisible,
		language = 'ja',
		componentOverrides = {},
		clientRouter = false,
	}: DiffFixtureOptions = {},
) {
	// Keep Astro's compiled modules and workspace dependencies under the same root.
	await mkdir(fixtureDir, { recursive: true });
	const repoRoot = await mkdtemp(join(fixtureDir, 'starlight-diff-e2e-'));
	const siteRoot = join(repoRoot, sitePath);
	const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' };
	const git = async (...args: string[]) =>
		(await run('git', args, { cwd: repoRoot, env: gitEnv })).stdout;
	let server: Awaited<ReturnType<typeof astroPreview>> | undefined;
	let devServer: Awaited<ReturnType<typeof astroDev>> | undefined;

	async function dispose() {
		try {
			await Promise.all([server?.stop(), devServer?.stop()]);
			if (devServer) await new Promise((resolve) => setTimeout(resolve, 600));
		} finally {
			await rm(repoRoot, { recursive: true, force: true });
		}
	}

	try {
		await cp(docs, siteRoot, {
			recursive: true,
			filter: (path) =>
				path === docs || !['.astro', 'dist', 'node_modules'].includes(path.slice(docs.length + 1)),
		});
		await writeFile(join(repoRoot, '.gitignore'), '.astro/\ndist/\n');
		const configPath = join(siteRoot, 'astro.config.mjs');
		let config = await readFile(configPath, 'utf8');
		const branch =
			baseBranch === null
				? undefined
				: `baseBranch: process.env.STARLIGHT_DIFF_TEST_BRANCH ?? ${JSON.stringify(baseBranch ?? defaultBase)}`;
		const pluginOptions = [
			branch,
			defaultVisible === undefined
				? undefined
				: `defaultVisible: ${JSON.stringify(defaultVisible)}`,
		]
			.filter((option) => option !== undefined)
			.join(', ');
		const pluginOptionsSource = pluginOptions ? `{ ${pluginOptions} }` : '{}';
		const components = {
			...componentOverrides,
			...(clientRouter ? { Head: './src/components/ClientRouterHead.astro' } : {}),
		};
		if (clientRouter) {
			const headPath = join(siteRoot, 'src/components/ClientRouterHead.astro');
			await mkdir(dirname(headPath), { recursive: true });
			await writeFile(
				headPath,
				`---
import { ClientRouter } from 'astro:transitions';
const { head } = Astro.locals.starlightRoute;
---
{head.map(({ tag: Tag, attrs, content }) => <Tag {...attrs} set:html={content} />)}
<ClientRouter />
`,
			);
		}
		config = config
			.replace(
				/const config =\s*environments\[[^\]]+\];/,
				`const config = { ...environments.local, base: ${JSON.stringify(base?.replace(/\/$/, '') ?? '')} };`,
			)
			.replace(
				'defineConfig({',
				"defineConfig({\n\tcacheDir: './.astro/cache',\n\tvite: { cacheDir: './.astro/vite' },",
			)
			.replace(
				/starlightDiff\(\{\s*baseBranch:\s*config\.baseBranch,\s*defaultVisible:\s*config\.defaultVisible,?\s*\}\)/,
				`starlightDiff(${pluginOptionsSource})`,
			);
		const locales = {
			ja: "defaultLocale: 'ja',\n\t\t\tlocales: { ja: { label: '日本語', lang: 'ja' } }",
			en: "defaultLocale: 'en',\n\t\t\tlocales: { en: { label: 'English', lang: 'en' } }",
			'ja-en':
				"defaultLocale: 'ja',\n\t\t\tlocales: { ja: { label: '日本語', lang: 'ja' }, en: { label: 'English', lang: 'en' } }",
		};
		config = config
			.replace(/defaultLocale: 'ja',\s*locales: \{(?:.|\n)*?\}\s*\},/, `${locales[language]},`)
			.replace(
				"title: 'Starlight Diff',",
				`title: 'Starlight Diff',${Object.keys(components).length === 0 ? '' : `\n\t\t\tcomponents: ${JSON.stringify(components)},`}`,
			);
		await writeFile(configPath, config);
		await prepare?.(siteRoot);
		await git('init', '--initial-branch', defaultBase);
		await git('config', 'user.name', 'Starlight Diff Tests');
		await git('config', 'user.email', 'starlight-diff@example.invalid');
		await git('add', '--all');
		await git('commit', '--quiet', '-m', 'Create diff baseline');
		await git('switch', '--quiet', '-c', 'diff-work');
	} catch (error) {
		await dispose();
		throw error;
	}

	return {
		repoRoot,
		siteRoot,
		git,
		async build(baseBranch = defaultBase) {
			try {
				const { stdout, stderr } = await run(process.execPath, [astroCli, 'build'], {
					cwd: siteRoot,
					env: { ...gitEnv, ASTRO_TELEMETRY_DISABLED: '1', STARLIGHT_DIFF_TEST_BRANCH: baseBranch },
					timeout: 45_000,
					maxBuffer: 4 * 1024 * 1024,
				});
				return { code: 0, stdout, stderr };
			} catch (error) {
				const failure = error as NodeJS.ErrnoException & { stdout: string; stderr: string };
				if (typeof failure.code !== 'number') throw error;
				return { code: failure.code, stdout: failure.stdout, stderr: failure.stderr };
			}
		},
		async preview() {
			server ??= await astroPreview({
				root: siteRoot,
				server: { host: '127.0.0.1', port: 0 },
				logLevel: 'silent',
			});
			return `http://127.0.0.1:${server.port}`;
		},
		async dev() {
			devServer ??= await astroDev({
				root: siteRoot,
				server: { host: '127.0.0.1', port: 0 },
				logLevel: 'silent',
			});
			return `http://127.0.0.1:${devServer.address.port}`;
		},
		dispose,
	};
}

type DiffFixture = Omit<Awaited<ReturnType<typeof createDiffFixture>>, 'dispose'>;

export const test = base.extend<{
	diffFixture: (prepare?: Prepare, options?: DiffFixtureOptions) => Promise<DiffFixture>;
}>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright requires an object pattern for fixture dependencies.
	diffFixture: async ({}, use) => {
		const fixtures: Awaited<ReturnType<typeof createDiffFixture>>[] = [];
		try {
			await use(async (prepare, options) => {
				const fixture = await createDiffFixture(prepare, options);
				fixtures.push(fixture);
				return fixture;
			});
		} finally {
			await Promise.all(fixtures.map((fixture) => fixture.dispose()));
		}
	},
});

export { expect } from '@playwright/test';
