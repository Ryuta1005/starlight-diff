import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { delimiter, dirname, join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectChangedSources, createGit, openComparison } from './git.js';

vi.mock('node:fs/promises', async (importOriginal) => {
	const fs = await importOriginal<typeof import('node:fs/promises')>();
	return { ...fs, readFile: vi.fn(fs.readFile) };
});

let repoRoot: string;
let projectRoot: string;
let baselineCommit: string;

function git(...args: string[]): string {
	return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trimEnd();
}

async function write(repoPath: string, content: string | Buffer): Promise<void> {
	const path = join(repoRoot, repoPath);
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, content);
}

function siteConfig() {
	const root = pathToFileURL(projectRoot + sep);
	return { root, srcDir: new URL('src/', root) };
}

beforeEach(async () => {
	vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);
	vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
	repoRoot = await realpath(await mkdtemp(join(tmpdir(), 'starlight-diff-git-test-')));
	projectRoot = join(repoRoot, 'site');
	git('init', '-b', 'baseline', '--quiet');
	git('config', 'user.name', 'Diff Test');
	git('config', 'user.email', 'diff-test@example.invalid');
	git('config', 'commit.gpgSign', 'false');
	await write('site/src/content/docs/document.md', 'baseline\n');
	git('add', '.');
	git('commit', '-qm', 'Baseline');
	baselineCommit = git('rev-parse', 'HEAD');
	git('switch', '-qc', 'work');
});

afterEach(async () => {
	vi.unstubAllEnvs();
	vi.mocked(readFile).mockReset();
	await rm(repoRoot, { recursive: true, force: true });
});

describe('Git comparison foundation', () => {
	it('discovers the worktree from a nested Astro root and resolves an exact local branch', async () => {
		const root = pathToFileURL(projectRoot + sep);
		git('branch', 'release/base', baselineCommit);
		git('tag', 'tag-only');
		git('update-ref', 'refs/remotes/origin/remote-only', baselineCommit);

		const { repoRoot: found, base } = await openComparison(root, 'release/base');
		expect(found).toBe(repoRoot);
		expect(base).toEqual({ name: 'release/base', commitId: baselineCommit });
		for (const invalid of [
			'base',
			'tag-only',
			'origin/remote-only',
			'baseline~0',
			baselineCommit,
		]) {
			await expect(openComparison(root, invalid)).rejects.toThrow();
		}
	});

	it('keeps a comparison pinned when the branch moves', async () => {
		const root = pathToFileURL(projectRoot + sep);
		const comparison = await openComparison(root, 'baseline');
		await write('site/src/content/docs/document.md', 'new branch tip\n');
		git('commit', '-qam', 'Advance branch');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));

		expect(git('show', 'baseline:site/src/content/docs/document.md')).toBe('new branch tip');
		expect(
			await comparison.git.raw([
				'show',
				`${comparison.base.commitId}:site/src/content/docs/document.md`,
			]),
		).toBe('baseline\n');
	});

	it.skipIf(process.platform === 'win32')('checks both the exit status and stderr', async () => {
		const bin = join(repoRoot, 'test-bin');
		await mkdir(bin);
		await writeFile(
			join(bin, 'git'),
			`#!/bin/sh
if [ "$2" = diagnostic ]; then printf 'Git diagnostic\n' >&2; fi
printf 'stdout\n'
exit "$1"
`,
			{ mode: 0o755 },
		);
		vi.stubEnv('PATH', `${bin}${delimiter}${process.env.PATH}`);

		const client = createGit(repoRoot);
		await expect(client.raw(['0'])).resolves.toBe('stdout\n');
		await expect(client.raw(['0', 'diagnostic'])).resolves.toBe('stdout\n');
		await expect(client.raw(['1'])).rejects.toThrow('exit code 1');
		await expect(client.raw(['1', 'diagnostic'])).rejects.toThrow('Git diagnostic');
	});
});

describe('tracked Markdown diffs', () => {
	it('compares each matching worktree file with its own baseline blob', async () => {
		const docs = 'site/src/content/docs/';
		const sources = [
			[`${docs}first/same.md`, 'first baseline\n', 'first worktree\n'],
			[`${docs}second/same.md`, 'second baseline\n', 'second worktree\n'],
			[`${docs}directory with spaces/author's page.mdx`, 'quoted baseline\n', 'quoted worktree\n'],
			[`${docs}unchanged.md`, 'unchanged\n', 'unchanged\n'],
			[`${docs}removed.md`, 'removed\n', null],
			[`${docs}binary-before.md`, Buffer.from([0, 1]), 'text after\n'],
			[`${docs}binary-after.md`, 'text before\n', Buffer.from([0, 2])],
			[`${docs}not-markdown.txt`, 'text before\n', 'text after\n'],
			['site/src/elsewhere.md', 'outside before\n', 'outside after\n'],
		] as const;
		for (const [path, previous] of sources) await write(path, previous);
		git('add', '.');
		git('commit', '-qm', 'Add baseline documents');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
		for (const [path, , current] of sources) {
			if (current === null) await rm(join(repoRoot, path));
			else await write(path, current);
		}

		const index = git('ls-files', '--stage');
		const changes = await collectChangedSources(siteConfig(), 'baseline');
		expect(changes).toHaveLength(4);
		expect(changes.find((change) => change.repoPath === `${docs}removed.md`)).toMatchObject({
			before: 'removed\n',
			after: undefined,
		});
		for (const [repoPath, previous, current] of sources.slice(0, 3)) {
			expect(changes.find((change) => change.repoPath === repoPath)).toMatchObject({
				sourcePath: repoPath.slice('site/'.length),
				before: previous,
				after: current,
			});
		}
		expect(git('ls-files', '--stage')).toBe(index);
	});
});

describe('working tree sources', () => {
	it('uses the worktree bytes across commits and staging, while honoring excludes for untracked sources', async () => {
		const docs = 'site/src/content/docs';
		const path = `${docs}/document.md`;
		const original = 'commits before\nstaging before\nworktree before\n';
		await write(path, original);
		git('commit', '-qam', 'Prepare worktree example');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
		await write(path, original.replace('commits before', 'committed after'));
		git('commit', '-qam', 'Commit one change');
		const staged = original
			.replace('commits before', 'committed after')
			.replace('staging before', 'staged after');
		await write(path, staged);
		git('add', path);
		await write('.gitignore', `/${path}\n/${docs}/ignored.md\n`);
		await write(path, staged.replace('worktree before', 'unstaged after'));
		await write(`${docs}/ignored.md`, 'ignored original\n');
		await write('.git/info/exclude', `/${docs}/excluded.md\n`);
		await write(`${docs}/excluded.md`, 'local exclude original\n');
		await write(`${docs}/new.md`, 'untracked original\n\n');

		const changes = await collectChangedSources(siteConfig(), 'baseline');
		expect(changes.map((change) => change.repoPath).sort()).toEqual([path, `${docs}/new.md`]);
		expect(changes.find((change) => change.repoPath === path)).toMatchObject({
			before: original,
			after: 'committed after\nstaged after\nunstaged after\n',
		});
		expect(changes.find((change) => change.repoPath === `${docs}/new.md`)).toMatchObject({
			before: undefined,
			after: 'untracked original\n\n',
		});
		const fileChanges = await collectChangedSources(siteConfig(), 'baseline', { filesOnly: true });
		expect(fileChanges.map((change) => change.repoPath)).toEqual([`${docs}/new.md`]);
	});

	it('compares a staged deletion recreated at the same path once, and uses empty input for new paths', async () => {
		const docs = 'site/src/content/docs';
		const recreated = `${docs}/document.md`;
		const beforeRename = `${docs}/before-rename.md`;
		const renamed = `${docs}/renamed.md`;
		const newTracked = `${docs}/tracked-new.md`;
		await write(beforeRename, 'renamed text\n');
		git('add', beforeRename);
		git('commit', '-qm', 'Prepare renamed source');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
		git('rm', '--quiet', recreated);
		await write(recreated, 'recreated text\n');
		git('mv', beforeRename, renamed);
		await write(newTracked, 'new tracked text\n');
		git('add', newTracked);

		const changes = await collectChangedSources(siteConfig(), 'baseline');
		expect(changes.map((change) => change.repoPath).sort()).toEqual([
			beforeRename,
			recreated,
			renamed,
			newTracked,
		]);
		expect(changes.find((change) => change.repoPath === recreated)).toMatchObject({
			before: 'baseline\n',
			after: 'recreated text\n',
		});
		expect(changes.find((change) => change.repoPath === renamed)).toMatchObject({
			before: undefined,
			after: 'renamed text\n',
		});
		expect(changes.find((change) => change.repoPath === newTracked)).toMatchObject({
			before: undefined,
			after: 'new tracked text\n',
		});
	});

	it('finds baseline files after the entire docs directory was removed', async () => {
		const docs = 'site/src/content/docs';
		await rm(join(repoRoot, docs), { recursive: true });
		expect(await collectChangedSources(siteConfig(), 'baseline', { filesOnly: true })).toEqual([
			{
				repoPath: `${docs}/document.md`,
				sourcePath: 'src/content/docs/document.md',
				before: 'baseline\n',
				after: undefined,
			},
		]);
	});
});

async function stubGit(script: string) {
	const bin = join(repoRoot, 'test-bin');
	const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trimEnd();
	await mkdir(bin);
	await writeFile(
		join(bin, 'git'),
		`#!/bin/sh\n${script}\nexec "$STARLIGHT_DIFF_TEST_REAL_GIT" "$@"\n`,
		{ mode: 0o755 },
	);
	vi.stubEnv('STARLIGHT_DIFF_TEST_REAL_GIT', realGit);
	vi.stubEnv('PATH', `${bin}${delimiter}${process.env.PATH}`);
}

describe('Git failures', () => {
	it('diagnoses an undetected repository and an unresolved branch', async () => {
		await expect(collectChangedSources(siteConfig(), 'missing-branch')).rejects.toThrow(
			/missing-branch.*resolve local branch/,
		);
		await rm(join(repoRoot, '.git'), { recursive: true });
		await expect(collectChangedSources(siteConfig(), 'baseline')).rejects.toThrow(
			/baseline.*detect Git worktree/,
		);
	});

	it('identifies a source that cannot be read', async () => {
		vi.mocked(readFile).mockRejectedValueOnce(new Error('simulated source read failure'));
		await expect(collectChangedSources(siteConfig(), 'baseline')).rejects.toThrow(
			/baseline.*read worktree source.*document\.md.*simulated source read failure/,
		);
	});

	it.skipIf(process.platform === 'win32')(
		'identifies a baseline blob that cannot be read',
		async () => {
			await stubGit(
				`if [ "$1" = cat-file ]; then printf 'simulated blob read failure\\n' >&2; exit 128; fi`,
			);
			await expect(collectChangedSources(siteConfig(), 'baseline')).rejects.toThrow(
				/baseline.*read baseline blob.*document\.md.*simulated blob read failure/,
			);
		},
	);

	it.skipIf(process.platform === 'win32')('propagates a failure to start Git', async () => {
		vi.stubEnv('PATH', join(repoRoot, 'missing-git'));
		await expect(collectChangedSources(siteConfig(), 'baseline')).rejects.toThrow(
			/baseline.*detect Git worktree.*(?:spawn|ENOENT)/,
		);
	});
});
