import { execFile, fork } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { devNull } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test as base } from '@playwright/test';
import { createFixtureSite, type DiffFixtureOptions, defaultBase } from './fixture-site.js';

const run = promisify(execFile);
const workspace = fileURLToPath(new URL('../../../', import.meta.url));
const nodeModules = join(workspace, 'node_modules');
const astroCli = join(nodeModules, 'astro/bin/astro.mjs');
// Vite ignores test-results when watching for content edits.
const fixtureDir = join(workspace, '.starlight-diff-tests');

type Prepare = (siteRoot: string) => Promise<void>;

function startServer(root: string, mode: 'dev' | 'preview', env: NodeJS.ProcessEnv) {
	const child = fork(new URL('./fixture-server.mjs', import.meta.url), [mode], {
		cwd: root,
		env: { ...env, ASTRO_TELEMETRY_DISABLED: '1' },
		execArgv: [],
	});
	const exited = new Promise<number | NodeJS.Signals | null>((resolve) => {
		child.once('exit', (code, signal) => resolve(signal ?? code));
	});
	const origin = new Promise<string>((resolve, reject) => {
		child.once('error', reject);
		child.once('message', (port: unknown) => {
			if (typeof port !== 'number' || port <= 0) return reject(new Error(`Invalid ${mode} port`));
			resolve(`http://127.0.0.1:${port}`);
		});
		child.once('exit', (code) => reject(new Error(`Astro ${mode} exited before ready: ${code}`)));
	});
	return {
		origin,
		async stop() {
			// A failed spawn rejects origin but has no process to disconnect or await.
			if (child.pid === undefined) return;
			if (child.connected) child.disconnect();
			let forced = false;
			const deadline = setTimeout(() => {
				forced = true;
				child.kill('SIGKILL');
			}, 5_000);
			const result = await exited;
			clearTimeout(deadline);
			if (forced) throw new Error(`Astro ${mode} shutdown timed out; exit: ${result}`);
			if (result !== 0) throw new Error(`Astro ${mode} exited unexpectedly: ${result}`);
		},
	};
}

async function createDiffFixture(prepare?: Prepare, options: DiffFixtureOptions = {}) {
	// Keep Astro's compiled modules and workspace dependencies under the same root.
	await mkdir(fixtureDir, { recursive: true });
	const repoRoot = await mkdtemp(join(fixtureDir, 'starlight-diff-e2e-'));
	const siteRoot = join(repoRoot, options.sitePath ?? 'docs');
	const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' };
	const git = async (...args: string[]) =>
		(await run('git', args, { cwd: repoRoot, env: gitEnv })).stdout;
	let server: ReturnType<typeof startServer> | undefined;
	let devServer: ReturnType<typeof startServer> | undefined;

	async function dispose() {
		try {
			const results = await Promise.allSettled([server?.stop(), devServer?.stop()]);
			for (const result of results) {
				if (result.status === 'rejected') throw result.reason;
			}
		} finally {
			await rm(repoRoot, { recursive: true, force: true });
		}
	}

	let buildArgs: Awaited<ReturnType<typeof createFixtureSite>>;
	try {
		buildArgs = await createFixtureSite(siteRoot, options);
		await writeFile(join(repoRoot, '.gitignore'), '.astro/\ndist/\n');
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

	async function runNode(args: string[], timeout: number) {
		try {
			const { stdout, stderr } = await run(process.execPath, args, {
				cwd: siteRoot,
				env: { ...gitEnv, ASTRO_TELEMETRY_DISABLED: '1' },
				timeout,
				maxBuffer: 4 * 1024 * 1024,
			});
			return { code: 0, stdout, stderr };
		} catch (error) {
			const failure = error as NodeJS.ErrnoException & { stdout: string; stderr: string };
			if (typeof failure.code !== 'number') throw error;
			return { code: failure.code, stdout: failure.stdout, stderr: failure.stderr };
		}
	}

	return {
		repoRoot,
		siteRoot,
		git,
		async build(baseBranch?: string) {
			return runNode([astroCli, 'build', ...(await buildArgs(baseBranch))], 45_000);
		},
		devFailure() {
			return runNode(
				[fileURLToPath(new URL('./fixture-server.mjs', import.meta.url)), 'dev'],
				15_000,
			);
		},
		async preview() {
			server ??= startServer(siteRoot, 'preview', gitEnv);
			return server.origin;
		},
		async dev() {
			devServer ??= startServer(siteRoot, 'dev', gitEnv);
			return devServer.origin;
		},
		async stopDev() {
			await devServer?.stop();
			devServer = undefined;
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
