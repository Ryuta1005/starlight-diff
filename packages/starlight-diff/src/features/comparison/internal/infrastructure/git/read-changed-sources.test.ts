import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { delimiter, dirname, join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Document } from '../../../../../domain/document/api';
import { createSimpleGitClient } from './create-git-client';
import { collectChangedDocuments, openComparison } from './read-changed-sources';

vi.mock('node:fs/promises', async (importOriginal) => {
	const fs = await importOriginal<typeof import('node:fs/promises')>();
	return { ...fs, readFile: vi.fn(fs.readFile), realpath: vi.fn(fs.realpath) };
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
	vi.mocked(readFile).mockReset();
	vi.mocked(realpath).mockReset();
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

const docs = 'site/src/content/docs';
const documentPath = `${docs}/document.md`;
function documentStates(documents: Document[]) {
	return JSON.parse(JSON.stringify(documents));
}

function snapshot() {
	git('add', '.');
	git('commit', '-qm', 'Additional baseline');
	git('branch', '-f', 'baseline', 'HEAD');
}

describe('tracked Markdown diffs', () => {
	it('treats Git-normalized line endings as unchanged without reading unchanged files', async () => {
		await write('.gitattributes', '*.md text eol=lf\n');
		snapshot();
		await write(documentPath, 'baseline\r\n');
		expect(await collectChangedDocuments(siteConfig(), 'baseline')).toEqual([]);
		expect(readFile).not.toHaveBeenCalled();
	});
	it('excludes hidden directories from additions, modifications and deletions', async () => {
		await write(`${docs}/.hidden/remove.md`, 'old');
		await write(`${docs}/.hidden/edit.mdx`, 'old');
		await write(`${docs}/.draft.md`, 'old');
		snapshot();
		await rm(join(repoRoot, docs, '.hidden/remove.md'));
		await write(`${docs}/.hidden/edit.mdx`, 'new');
		await write(`${docs}/.hidden/new.md`, 'new');
		await write(`${docs}/.draft.md`, 'new');
		expect(documentStates(await collectChangedDocuments(siteConfig(), 'baseline'))).toMatchObject([
			{ path: 'src/content/docs/.draft.md', documentChanges: [{ type: 'modified' }] },
		]);
	});
	it('selects both old and current documents under an external docsDir', async () => {
		const viewer = join(repoRoot, 'docs/viewer');
		await write('docs/retired.md', 'retired\n');
		await write('docs/guide.md', 'before\n');
		await write('docs/viewer/guide.md', 'excluded\n');
		await write('docs/viewer/retired.md', 'excluded\n');
		snapshot();
		await rm(join(repoRoot, 'docs/retired.md'));
		await rm(join(viewer, 'retired.md'));
		await write('docs/viewer/guide.md', 'ignored');
		await write('docs/viewer/new.md', 'ignored');
		await write('docs/guide.md', 'after\n');
		await write('docs/new.md', 'new');
		const changes = await collectChangedDocuments(siteConfigAt(viewer), 'baseline', {
			docsDir: '..',
			docsPattern: ['**/*.md', '!viewer/**/*.md'],
		});
		expect(changes).toHaveLength(3);
		expect(documentStates(changes)).toEqual(
			expect.arrayContaining([
				{
					path: '../retired.md',
					documentChanges: [{ type: 'deleted', before: 'retired\n' }],
				},
				{
					path: '../guide.md',
					documentChanges: [
						{
							type: 'modified',
							before: 'before\n',
							after: 'after\n',
							ranges: [{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } }],
						},
					],
				},
				{ path: '../new.md', documentChanges: [{ type: 'added' }] },
			]),
		);
		expect(readFile).not.toHaveBeenCalledWith(join(viewer, 'guide.md'));
	});
	it('preserves file names and associates disjoint patches with the correct original', async () => {
		const first = `${docs}/日本語/a's guide.mdx`;
		const second = `${docs}/nested/a's guide.mdx`;
		await write(first, 'a\nb\nc\n');
		await write(second, 'x\n');
		snapshot();
		await write(first, 'b\nc\nd\n');
		await write(second, 'y\n');
		const beforeIndex = git('ls-files', '--stage');
		const changes = await collectChangedDocuments(siteConfig(), 'baseline');
		expect(changes).toHaveLength(2);
		expect(documentStates(changes)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					path: "src/content/docs/日本語/a's guide.mdx",
					documentChanges: [
						expect.objectContaining({
							type: 'modified',
							before: 'a\nb\nc\n',
							after: 'b\nc\nd\n',
							ranges: [
								{ before: { start: 0, end: 1 }, after: { start: 0, end: 0 } },
								{ before: { start: 3, end: 3 }, after: { start: 2, end: 3 } },
							],
						}),
					],
				}),
				expect.objectContaining({
					path: "src/content/docs/nested/a's guide.mdx",
					documentChanges: [
						expect.objectContaining({
							type: 'modified',
							before: 'x\n',
							after: 'y\n',
							ranges: [{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } }],
						}),
					],
				}),
			]),
		);
		expect(git('ls-files', '--stage')).toBe(beforeIndex);
	});
	it('excludes binary originals on either side and untracked binary files', async () => {
		const bytes = Buffer.from([0, 1]);
		await write(`${docs}/before.md`, bytes);
		await write(`${docs}/deleted.mdx`, bytes);
		await write('.gitattributes', 'before.md diff\n');
		snapshot();
		await write(documentPath, bytes);
		await write(`${docs}/before.md`, 'text');
		await rm(join(repoRoot, docs, 'deleted.mdx'));
		await write(`${docs}/new.md`, bytes);
		expect(await collectChangedDocuments(siteConfig(), 'baseline')).toEqual([]);
	});
	it('allows the repository root as docsDir while keeping project-relative paths', async () => {
		await write('top.md', 'document');
		expect(
			documentStates(await collectChangedDocuments(siteConfig(), 'baseline', { docsDir: '..' })),
		).toEqual([{ path: '../top.md', documentChanges: [{ type: 'added' }] }]);
	});
	it.skipIf(process.platform === 'win32')(
		'ignores dangling links, directories and targets outside the repository',
		async () => {
			await symlink('missing', join(repoRoot, docs, 'dangling.md'));
			await symlink('.', join(repoRoot, docs, 'folder.md'));
			await symlink(devNull, join(repoRoot, docs, 'outside.md'));
			expect(await collectChangedDocuments(siteConfig(), 'baseline')).toEqual([]);
			expect(readFile).not.toHaveBeenCalled();
		},
	);
	it.skipIf(process.platform === 'win32')(
		'reports a symlink loop instead of treating the document as deleted',
		async () => {
			await symlink('loop.md', join(repoRoot, docs, 'loop.md'));
			await expect(collectChangedDocuments(siteConfig(), 'baseline')).rejects.toThrow(
				/read worktree source.*loop\.md.*ELOOP/,
			);
		},
	);
	it('does not compare an external directory outside the repository', async () => {
		expect(await collectChangedDocuments(siteConfig(), 'baseline', { docsDir: '../..' })).toEqual(
			[],
		);
	});
});

describe('working tree sources', () => {
	it('combines committed, staged, and unstaged edits while respecting ignore rules only for untracked files', async () => {
		const original = 'a\n-\nb\n-\nc\n';
		await write(documentPath, original);
		snapshot();
		await write(documentPath, 'A\n-\nb\n-\nc\n');
		git('commit', '-qam', 'Edit first');
		await write(documentPath, 'A\n-\nB\n-\nc\n');
		git('add', documentPath);
		await write(documentPath, 'A\n-\nB\n-\nC\n');
		await write('.gitignore', `/${documentPath}\n/${docs}/ignored.md\n`);
		await write(`${docs}/ignored.md`, 'ignored');
		await write('.git/info/exclude', `/${docs}/local.md\n`);
		await write(`${docs}/local.md`, 'local');
		expect(documentStates(await collectChangedDocuments(siteConfig(), 'baseline'))).toEqual([
			{
				path: 'src/content/docs/document.md',
				documentChanges: [
					{
						type: 'modified',
						before: original,
						after: 'A\n-\nB\n-\nC\n',
						ranges: [
							{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } },
							{ before: { start: 2, end: 3 }, after: { start: 2, end: 3 } },
							{ before: { start: 4, end: 5 }, after: { start: 4, end: 5 } },
						],
					},
				],
			},
		]);
	});
	it('treats renames as a deletion and addition and recognizes a new empty file', async () => {
		git('mv', documentPath, `${docs}/other.mdx`);
		await write(`${docs}/empty.md`, '');
		git('add', docs);
		const changes = await collectChangedDocuments(siteConfig(), 'baseline');
		expect(changes).toHaveLength(3);
		expect(documentStates(changes)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					path: 'src/content/docs/empty.md',
					documentChanges: [{ type: 'added' }],
				}),
				expect.objectContaining({
					path: 'src/content/docs/other.mdx',
					documentChanges: [{ type: 'added' }],
				}),
				expect.objectContaining({
					path: 'src/content/docs/document.md',
					documentChanges: [{ type: 'deleted', before: 'baseline\n' }],
				}),
			]),
		);
	});
	it('compares a recreated file against its original exactly once', async () => {
		git('rm', '--cached', documentPath);
		expect(await collectChangedDocuments(siteConfig(), 'baseline')).toEqual([]);
		await write(documentPath, 'baseline\nextra\n');
		expect(documentStates(await collectChangedDocuments(siteConfig(), 'baseline'))).toEqual([
			{
				path: 'src/content/docs/document.md',
				documentChanges: [
					{
						type: 'modified',
						before: 'baseline\n',
						after: 'baseline\nextra\n',
						ranges: [{ before: { start: 1, end: 1 }, after: { start: 1, end: 2 } }],
					},
				],
			},
		]);
	});
	it('omits an ignored file remaining at its original path after it was untracked', async () => {
		git('rm', '--cached', documentPath);
		await write('.gitignore', `/${documentPath}\n`);
		expect(await collectChangedDocuments(siteConfig(), 'baseline')).toEqual([]);
		expect(readFile).not.toHaveBeenCalled();
	});
	it('finds the old source after the entire directory was removed', async () => {
		await rm(join(repoRoot, docs), { recursive: true });
		expect(documentStates(await collectChangedDocuments(siteConfig(), 'baseline'))).toEqual([
			{
				path: 'src/content/docs/document.md',
				documentChanges: [{ type: 'deleted', before: 'baseline\n' }],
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
		{
			mode: 0o755,
		},
	);
	vi.stubEnv('STARLIGHT_DIFF_TEST_REAL_GIT', realGit);
	vi.stubEnv('PATH', `${bin}${delimiter}${process.env.PATH}`);
}

describe('Git failures', () => {
	it('diagnoses an undetected repository and an unresolved branch', async () => {
		await expect(collectChangedDocuments(siteConfig(), 'missing-branch')).rejects.toThrow(
			/missing-branch.*resolve local branch/,
		);
		await rm(join(repoRoot, '.git'), { recursive: true });
		await expect(collectChangedDocuments(siteConfig(), 'baseline')).rejects.toThrow(
			/baseline.*detect Git worktree/,
		);
	});

	it('retains an unexpected failure when locating the docs directory', async () => {
		vi.mocked(realpath).mockRejectedValueOnce('lookup failed');
		await expect(collectChangedDocuments(siteConfig(), 'baseline')).rejects.toMatchObject({
			message: expect.stringMatching(/baseline.*locate docs sources.*docs.*lookup failed/),
			cause: 'lookup failed',
		});
	});

	it.skipIf(process.platform === 'win32')(
		'identifies the Git operation and path when a patch is malformed',
		async () => {
			await stubGit(
				`if [ "$2" = diff ]; then printf ':100644 100644 aaaa bbbb M\\0${documentPath}\\0\\0diff --git a b\\n@@ -bad +1 @@\\n'; exit 0; fi`,
			);
			await expect(collectChangedDocuments(siteConfig(), 'baseline')).rejects.toThrow(
				/baseline.*read Git diff.*document\.md.*Invalid hunk/,
			);
		},
	);

	it('reports source read failure with branch, path and original cause', async () => {
		await write(documentPath, 'new');
		const failure = new Error('source failed');
		vi.mocked(readFile).mockRejectedValueOnce(failure);
		const changes = collectChangedDocuments(siteConfig(), 'baseline');
		await expect(changes).rejects.toThrow(
			/baseline.*read worktree source.*document\.md.*source failed/,
		);
		await expect(changes).rejects.toMatchObject({ cause: failure });
	});

	it.skipIf(process.platform === 'win32')(
		'identifies a baseline blob that cannot be read',
		async () => {
			await write('site/src/content/docs/document.md', 'changed from baseline\n');
			await stubGit(
				`if [ "$1" = cat-file ]; then printf 'simulated blob read failure\\n' >&2; exit 128; fi`,
			);
			await expect(collectChangedDocuments(siteConfig(), 'baseline')).rejects.toThrow(
				/baseline.*read baseline blob.*document\.md.*simulated blob read failure/,
			);
		},
	);

	it.skipIf(process.platform === 'win32')('propagates a failure to start Git', async () => {
		vi.stubEnv('PATH', join(repoRoot, 'missing-git'));
		await expect(collectChangedDocuments(siteConfig(), 'baseline')).rejects.toThrow(
			/baseline.*detect Git worktree.*(?:spawn|ENOENT)/,
		);
	});
});
