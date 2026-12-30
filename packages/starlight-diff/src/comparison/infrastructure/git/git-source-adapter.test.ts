import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { delimiter, dirname, join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { SimpleGit, SimpleGitOptions } from 'simple-git';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectChangedSources, createDocsMatcher, openComparison } from './git-source-adapter.js';
import { createSimpleGitClient } from './simple-git-client.js';

vi.mock('node:crypto', async (importOriginal) => {
	const crypto = await importOriginal<typeof import('node:crypto')>();
	return { ...crypto, createHash: vi.fn(crypto.createHash) };
});

vi.mock('node:fs/promises', async (importOriginal) => {
	const fs = await importOriginal<typeof import('node:fs/promises')>();
	return { ...fs, readFile: vi.fn(fs.readFile) };
});

// Observe the Git operations while delegating to the real repository.
const gitCommands = vi.hoisted(() => ({
	raw: vi.fn((client: SimpleGit, commands: string[]): Promise<string> => client.raw(commands)),
	catFile: vi.fn(
		(client: SimpleGit, commands: string[]): Promise<Buffer> => client.binaryCatFile(commands),
	),
}));

vi.mock('simple-git', async (importOriginal) => {
	const actual = await importOriginal<typeof import('simple-git')>();
	return {
		...actual,
		simpleGit(options: Partial<SimpleGitOptions>) {
			const client = actual.simpleGit(options);
			return {
				raw: (commands: string[]) => gitCommands.raw(client, commands),
				binaryCatFile: (commands: string[]) => gitCommands.catFile(client, commands),
			};
		},
	};
});

let repoRoot: string;
let projectRoot: string;
let baselineCommit: string;

function git(...args: string[]): string {
	return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trimEnd();
}

function gitAt(directory: string, ...args: string[]): string {
	return execFileSync('git', ['-C', directory, ...args], { encoding: 'utf8' }).trimEnd();
}

async function createObjectFormatFixture(objectFormat: 'sha1' | 'sha256', bytes: Buffer) {
	const fixtureRoot = join(repoRoot, `object-format-${objectFormat}`);
	const sourcePath = 'site/src/content/docs/document.md';
	const sourceFile = join(fixtureRoot, sourcePath);
	await mkdir(fixtureRoot, { recursive: true });
	gitAt(fixtureRoot, 'init', `--object-format=${objectFormat}`, '-b', 'baseline', '--quiet');
	gitAt(fixtureRoot, 'config', 'user.name', 'Diff Test');
	gitAt(fixtureRoot, 'config', 'user.email', 'diff-test@example.invalid');
	gitAt(fixtureRoot, 'config', 'commit.gpgSign', 'false');
	await mkdir(dirname(sourceFile), { recursive: true });
	await writeFile(sourceFile, bytes);
	gitAt(fixtureRoot, 'add', sourcePath);
	gitAt(fixtureRoot, 'commit', '-qm', 'Byte sequence baseline');
	const expectedBlobId = gitAt(fixtureRoot, 'rev-parse', `baseline:${sourcePath}`);
	const computedBlobId = execFileSync(
		'git',
		['-C', fixtureRoot, 'hash-object', '--stdin', '--no-filters'],
		{ encoding: 'utf8', input: bytes },
	).trimEnd();
	gitAt(fixtureRoot, 'switch', '-qc', 'work');
	await writeFile(sourceFile, bytes);
	return {
		fixtureProject: join(fixtureRoot, 'site'),
		expectedBlobId,
		computedBlobId,
	};
}

async function write(repoPath: string, content: string | Buffer): Promise<void> {
	const path = join(repoRoot, repoPath);
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, content);
}

function siteConfig() {
	return siteConfigAt(projectRoot);
}

function siteConfigAt(path: string) {
	const root = pathToFileURL(path + sep);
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
	vi.mocked(createHash).mockReset();
	vi.mocked(readFile).mockReset();
	gitCommands.raw.mockReset();
	gitCommands.catFile.mockReset();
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

		const client = createSimpleGitClient(repoRoot);
		await expect(client.raw(['0'])).resolves.toBe('stdout\n');
		await expect(client.raw(['0', 'diagnostic'])).resolves.toBe('stdout\n');
		await expect(client.raw(['1'])).rejects.toThrow('exit code 1');
		await expect(client.raw(['1', 'diagnostic'])).rejects.toThrow('Git diagnostic');
	});
});

describe('tracked Markdown diffs', () => {
	it.each([
		[undefined, 'guide.markdown', true],
		[undefined, 'guide.mdown', true],
		[undefined, 'guide.mkdn', true],
		[undefined, 'guide.mkd', true],
		[undefined, 'guide.mdwn', true],
		[undefined, '.draft.md', true],
		[undefined, 'nested/.draft.md', true],
		[undefined, '.draft.MD', false],
		[undefined, 'page.mdoc', false],
		[undefined, '.hidden/page.md', false],
		[undefined, 'nested/.hidden/page.md', false],
		[undefined, '_private.md', false],
		[undefined, 'nested/_private.mdx', false],
		['**/*.md', 'nested/page.md', true],
		['**/*.md', 'nested/page.mdx', false],
		['**/*.md', 'nested/page.MD', false],
		['**/*.md', '.hidden/page.md', false],
		['**/*.md', 'notes/.hidden.md', false],
		[['**/*.{md,mdx}', '!viewer/**/*.md'], 'viewer/README.md', false],
		[['!viewer/**/*.md', '**/*.{md,mdx}'], 'viewer/README.md', false],
		[['**/*.{md,mdx}', '!viewer/**/*.md'], 'guides/page.mdx', true],
		[['**/*.md', '!viewer'], 'viewer/nested/page.md', false],
		[['**/*.md', '!viewer'], 'viewer-other/page.md', true],
		['!(viewer)/**/*.md', 'guides/page.md', true],
		['!(viewer)/**/*.md', 'viewer/page.md', false],
		[[], 'page.md', false],
		[['!viewer/**/*.md'], 'page.md', false],
		['**/*', 'page.txt', false],
	] as const)('matches docsPattern %j against %s as %s', (pattern, path, expected) => {
		const docsPattern =
			pattern === undefined || typeof pattern === 'string' ? pattern : [...pattern];
		expect(createDocsMatcher(docsPattern)(path)).toBe(expected);
	});

	it('excludes hidden directories from additions, modifications, and deletions by default', async () => {
		const hidden = 'site/src/content/docs/.hidden';
		const standardDraft = 'site/src/content/docs/.draft.md';
		const nestedDraft = 'site/src/content/docs/nested/.draft.md';
		await write(`${hidden}/modified.md`, 'baseline modified body\n');
		await write(`${hidden}/modified.mdx`, 'baseline modified MDX body\n');
		await write(`${hidden}/deleted.md`, 'baseline deleted body\n');
		await write(`${hidden}/deleted.mdx`, 'baseline deleted MDX body\n');
		await write(`${hidden}/nested/modified.mdx`, 'baseline nested modified MDX body\n');
		await write(`${hidden}/nested/deleted.md`, 'baseline nested deleted body\n');
		await write(`${hidden}/nested/deleted.mdx`, 'baseline nested deleted MDX body\n');
		await write('site/src/content/docs/nested/_private.md', 'baseline private body\n');
		await write(standardDraft, 'baseline draft body\n');
		await write(nestedDraft, 'baseline nested draft body\n');
		git('add', '.');
		git('commit', '-qm', 'Add hidden-directory baseline sources');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));

		await write(`${hidden}/modified.md`, 'updated hidden body\n');
		await write(`${hidden}/modified.mdx`, 'updated hidden MDX body\n');
		await write(`${hidden}/added.md`, 'new hidden body\n');
		await write(`${hidden}/added.mdx`, 'new hidden MDX body\n');
		await write(`${hidden}/nested/modified.mdx`, 'updated nested hidden MDX body\n');
		await write(`${hidden}/nested/added.mdx`, 'new nested hidden MDX body\n');
		await rm(join(repoRoot, `${hidden}/deleted.md`));
		await rm(join(repoRoot, `${hidden}/deleted.mdx`));
		await rm(join(repoRoot, `${hidden}/nested/deleted.md`));
		await rm(join(repoRoot, `${hidden}/nested/deleted.mdx`));
		await write('site/src/content/docs/nested/_private.md', 'updated private body\n');
		await write('site/src/content/docs/nested/_added.md', 'new private body\n');
		await write(standardDraft, 'updated draft body\n');
		await write(nestedDraft, 'updated nested draft body\n');

		const changes = await collectChangedSources(siteConfig(), 'baseline');
		expect(changes.map(({ sourcePath }) => sourcePath).sort()).toEqual([
			'src/content/docs/.draft.md',
			'src/content/docs/nested/.draft.md',
		]);
	});

	it('filters both baseline and worktree before reading excluded sources', async () => {
		const siteRoot = join(repoRoot, 'docs/viewer');
		await mkdir(join(siteRoot, 'src'), { recursive: true });
		const root = pathToFileURL(siteRoot + sep);
		const config = { root, srcDir: new URL('src/', root) };
		await write('docs/retired.md', 'retired body\n');
		await write('docs/viewer/README.md', 'excluded baseline body\n');
		await write('docs/viewer/modified.md', 'excluded old body\n');
		git('add', 'docs');
		git('commit', '-qm', 'External baseline with non-docs');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
		const excludedBlobs = ['README.md', 'modified.md'].map((name) =>
			git('rev-parse', `baseline:docs/viewer/${name}`),
		);
		await rm(join(repoRoot, 'docs/retired.md'));
		await rm(join(siteRoot, 'README.md'));
		await write('docs/viewer/modified.md', 'excluded new body\n');
		await write('docs/viewer/new.md', 'excluded addition\n');
		await write('docs/new.md', 'new document\n');
		const options = { docsDir: '..', docsPattern: ['**/*.md', '!viewer/**/*.md'] };
		if (process.platform !== 'win32') {
			await stubGit(
				`if [ "$1" = cat-file ] && { [ "$3" = ${excludedBlobs[0]} ] || [ "$3" = ${excludedBlobs[1]} ]; }; then echo 'Excluded blob must not be read' >&2; exit 1; fi`,
			);
		}
		const changes = await collectChangedSources(config, 'baseline', options);
		expect(changes.map(({ sourcePath }) => sourcePath).sort()).toEqual([
			'../new.md',
			'../retired.md',
		]);
		expect(changes.find(({ after }) => after === undefined)?.before).toBe('retired body\n');
		expect(vi.mocked(readFile).mock.calls.map(([path]) => String(path))).not.toContain(
			join(siteRoot, 'modified.md'),
		);
		expect(
			await collectChangedSources(config, 'baseline', { ...options, sourcePath: '../retired.md' }),
		).toEqual([]);
		expect(
			await collectChangedSources(config, 'baseline', { ...options, sourcePath: 'modified.md' }),
		).toEqual([]);
		expect(
			await collectChangedSources(config, 'baseline', { ...options, sourcePath: '../new.md' }),
		).toMatchObject([{ sourcePath: '../new.md', after: 'new document\n' }]);
	});

	it('retains all Markdown and MDX when docsDir is supplied without docsPattern', async () => {
		await write('site/README.md', 'baseline readme\n');
		git('add', 'site/README.md');
		git('commit', '-qm', 'README baseline');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
		await rm(join(projectRoot, 'README.md'));
		expect(await collectChangedSources(siteConfig(), 'baseline', { docsDir: '.' })).toMatchObject([
			{ sourcePath: 'README.md', before: 'baseline readme\n', after: undefined },
		]);
	});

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

	it.each(['sha1', 'sha256'] as const)(
		'skips baseline reads when the current byte sequence has the same %s blob ID',
		async (objectFormat) => {
			const bytes = Buffer.from([0x61, 0x0d, 0x0a, 0x00, 0xff]);
			const fixture = await createObjectFormatFixture(objectFormat, bytes);

			const config = siteConfigAt(fixture.fixtureProject);
			expect(fixture.computedBlobId).toBe(fixture.expectedBlobId);
			expect(await collectChangedSources(config, 'baseline')).toEqual([]);
			expect(gitCommands.catFile).not.toHaveBeenCalled();
		},
	);

	it('reads only the baseline blobs needed for modified and deleted sources', async () => {
		const docs = 'site/src/content/docs';
		await write(`${docs}/modified.md`, 'before\n');
		await write(`${docs}/deleted.md`, 'removed\n');
		await write(`${docs}/unchanged.md`, 'same\n');
		git('add', docs);
		git('commit', '-qm', 'Prepare selective blob reads');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
		await write(`${docs}/modified.md`, 'after\n');
		await rm(join(repoRoot, `${docs}/deleted.md`));

		const changes = await collectChangedSources(siteConfig(), 'baseline');
		expect(changes.map(({ repoPath }) => repoPath).sort()).toEqual([
			`${docs}/deleted.md`,
			`${docs}/modified.md`,
		]);
		expect(gitCommands.catFile.mock.calls.map(([, commands]) => commands[1]).sort()).toEqual(
			[
				git('rev-parse', `baseline:${docs}/deleted.md`),
				git('rev-parse', `baseline:${docs}/modified.md`),
			].sort(),
		);
	});

	it.each([
		{
			contents: 'the original blob',
			current: 'baseline\n',
			expectedChanges: [
				{
					repoPath: 'site/src/content/docs/document.md',
					sourcePath: 'src/content/docs/document.md',
					before: 'replacement\n',
					after: 'baseline\n',
				},
			],
		},
		{ contents: 'the replacement blob', current: 'replacement\n', expectedChanges: [] },
	])(
		'compares the replacement blob with a worktree containing $contents',
		async ({ current, expectedChanges }) => {
			const repoPath = 'site/src/content/docs/document.md';
			const originalBlobId = git('rev-parse', `baseline:${repoPath}`);
			await write('replacement.txt', 'replacement\n');
			const replacementBlobId = git('hash-object', '-w', 'replacement.txt');
			git('replace', originalBlobId, replacementBlobId);
			await write(repoPath, current);

			expect(await collectChangedSources(siteConfig(), 'baseline')).toEqual(expectedChanges);
			expect(gitCommands.catFile.mock.calls.map(([, commands]) => commands)).toEqual([
				['blob', originalBlobId],
			]);
			expect(vi.mocked(createHash)).not.toHaveBeenCalled();
		},
	);

	describe('unrecognized baseline blob IDs', () => {
		const repoPath = 'site/src/content/docs/document.md';
		const cases = [
			{
				condition: 'the source has changed',
				current: 'after\n',
				expectedChanges: [
					{
						repoPath,
						sourcePath: 'src/content/docs/document.md',
						before: 'baseline\n',
						after: 'after\n',
					},
				],
			},
			{ condition: 'the source is unchanged', current: 'baseline\n', expectedChanges: [] },
		];

		it.each(cases)(
			'falls back to byte comparison for a 12-digit blob ID when $condition',
			async ({ current, expectedChanges }) => {
				const abbreviatedBlobId = git('rev-parse', '--short=12', `baseline:${repoPath}`);
				await write(repoPath, current);
				mockRawCommand(['--literal-pathspecs', 'ls-tree'], (client, commands) =>
					client.raw([...commands.slice(0, 2), '--abbrev=12', ...commands.slice(2)]),
				);

				expect(await collectChangedSources(siteConfig(), 'baseline')).toEqual(expectedChanges);
				expect(abbreviatedBlobId).toMatch(/^[a-f0-9]{12}$/);
				expect(gitCommands.catFile.mock.calls.map(([, commands]) => commands)).toEqual([
					['blob', abbreviatedBlobId],
				]);
				expect(vi.mocked(createHash)).not.toHaveBeenCalled();
			},
		);

		it.each(cases)(
			'falls back to byte comparison for a non-hexadecimal blob ID when $condition',
			async ({ current, expectedChanges }) => {
				const originalBlobId = git('rev-parse', `baseline:${repoPath}`);
				const aliasBlobId = `z${originalBlobId.slice(1)}`;
				await write(repoPath, current);
				mockRawCommand(
					['--literal-pathspecs', 'ls-tree'],
					async () => `100644 blob ${aliasBlobId}\t${repoPath}\0`,
				);
				gitCommands.catFile.mockImplementation((client) =>
					client.binaryCatFile(['blob', originalBlobId]),
				);

				expect(await collectChangedSources(siteConfig(), 'baseline')).toEqual(expectedChanges);
				expect(gitCommands.catFile.mock.calls.map(([, commands]) => commands)).toEqual([
					['blob', aliasBlobId],
				]);
				expect(vi.mocked(createHash)).not.toHaveBeenCalled();
			},
		);
	});

	it('reports a failure to enumerate replacement refs', async () => {
		await write('site/src/content/docs/document.md', 'changed\n');
		mockRawCommand(['replace', '--list'], async () => {
			throw new Error('simulated replacement list failure');
		});

		await expect(collectChangedSources(siteConfig(), 'baseline')).rejects.toThrow(
			/baseline.*list replacement refs.*simulated replacement list failure/,
		);
	});

	it('maps a project-root-relative external docsDir to collection file paths', async () => {
		const docsRoot = 'docs';
		const siteRoot = join(repoRoot, docsRoot, 'viewer');
		await mkdir(join(siteRoot, 'src'), { recursive: true });
		const root = pathToFileURL(siteRoot + sep);
		const config = { root, srcDir: new URL('src/', root) };
		await write(`${docsRoot}/example.md`, 'before external content\n');
		await write(`${docsRoot}/retired.md`, 'retired external content\n');
		git('add', docsRoot);
		git('commit', '-qm', 'Add external docs baseline');
		git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));

		await write(`${docsRoot}/example.md`, 'after external content\n');
		await write(`${docsRoot}/new.md`, 'new external content\n');
		await rm(join(repoRoot, docsRoot, 'retired.md'));

		const changes = await collectChangedSources(config, 'baseline', { docsDir: '..' });
		expect(changes.map(({ repoPath }) => repoPath).sort()).toEqual([
			'docs/example.md',
			'docs/new.md',
			'docs/retired.md',
		]);
		expect(changes.find(({ repoPath }) => repoPath === 'docs/example.md')).toMatchObject({
			sourcePath: '../example.md',
			before: 'before external content\n',
			after: 'after external content\n',
		});
		expect(changes.find(({ repoPath }) => repoPath === 'docs/new.md')).toMatchObject({
			sourcePath: '../new.md',
			before: undefined,
			after: 'new external content\n',
		});
		expect(changes.find(({ repoPath }) => repoPath === 'docs/retired.md')).toMatchObject({
			sourcePath: '../retired.md',
			before: 'retired external content\n',
			after: undefined,
		});
		await expect(
			collectChangedSources(config, 'baseline', { docsDir: '..', sourcePath: '../example.md' }),
		).resolves.toMatchObject([{ repoPath: 'docs/example.md', sourcePath: '../example.md' }]);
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
		const document = await collectChangedSources(siteConfig(), 'baseline', {
			sourcePath: 'src/content/docs/document.md',
		});
		expect(document).toMatchObject([
			{
				repoPath: path,
				before: original,
				after: 'committed after\nstaged after\nunstaged after\n',
			},
		]);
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
		expect(await collectChangedSources(siteConfig(), 'baseline', {})).toEqual([
			{
				repoPath: `${docs}/document.md`,
				sourcePath: 'src/content/docs/document.md',
				before: 'baseline\n',
				after: undefined,
			},
		]);
	});
});

function mockRawCommand(
	prefix: string[],
	run: (client: SimpleGit, commands: string[]) => Promise<string>,
) {
	gitCommands.raw.mockImplementation((client, commands) => {
		if (prefix.every((part, index) => commands[index] === part)) return run(client, commands);
		return client.raw(commands);
	});
}

async function stubGit(script: string) {
	const bin = join(repoRoot, 'test-bin');
	const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trimEnd();
	await mkdir(bin);
	await writeFile(
		join(bin, 'git'),
		`#!/bin/sh\n${script}\nexec "$STARLIGHT_DIFF_TEST_REAL_GIT" "$@"\n`,
		{
			mode: 0o755,
		},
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

	it('identifies a worktree blob ID that cannot be calculated and retains its cause', async () => {
		const cause = new Error('simulated hash calculation failure');
		vi.mocked(createHash).mockImplementationOnce(() => {
			throw cause;
		});

		const comparison = collectChangedSources(siteConfig(), 'baseline');
		await expect(comparison).rejects.toThrow(
			/baseline.*calculate worktree blob ID.*site\/src\/content\/docs\/document\.md.*simulated hash calculation failure/,
		);
		await expect(comparison.catch((error: Error) => error.cause)).resolves.toBe(cause);
	});

	it.skipIf(process.platform === 'win32')(
		'identifies a baseline blob that cannot be read',
		async () => {
			await write('site/src/content/docs/document.md', 'changed from baseline\n');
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
