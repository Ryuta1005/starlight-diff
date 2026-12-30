import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPatch } from 'diff';
import type { ChangedSourceReader } from '../../application/prepare-diffs';
import { resolveDocsPath } from '../../application/resolve-document-source-path';
import type { ChangeRange, LineRange } from '../../domain/change-range';
import { createDocsMatcher } from '../../domain/match-documents';
import type { SourceChange } from '../../domain/source-change';
import { createSimpleGitClient } from './create-git-client';
import { type FilePatch, parsePatches, parseRanges } from './parse-patch';

async function runOperation<T>(
	baseBranch: string,
	operation: string,
	run: () => T | Promise<T>,
	path?: string,
): Promise<T> {
	try {
		return await run();
	} catch (cause) {
		const detail = cause instanceof Error ? cause.message : String(cause);
		const target = path === undefined ? '' : ` ${JSON.stringify(path)}`;
		throw new Error(
			`starlight-diff (${JSON.stringify(baseBranch)}): ${operation}${target}: ${detail}`,
			{ cause },
		);
	}
}

export async function openComparison(root: URL, baseBranch: string) {
	const repoRoot = await runOperation(baseBranch, 'detect Git worktree', async () => {
		const path = await createSimpleGitClient(fileURLToPath(root)).raw([
			'rev-parse',
			'--show-toplevel',
		]);
		return path.replace(/\n$/, '');
	});
	return runOperation(baseBranch, 'resolve local branch', async () => {
		const git = createSimpleGitClient(repoRoot);
		const objectId = (
			await git.raw(['show-ref', '--verify', '--hash', '--', `refs/heads/${baseBranch}`])
		).trim();
		const commitId = (await git.raw(['rev-parse', '--verify', `${objectId}^{commit}`])).trim();
		const base = { name: baseBranch, commitId };
		return { repoRoot, git, base };
	});
}

function isInside(dir: string, path: string) {
	const fromDir = relative(dir, path);
	return !isAbsolute(fromDir) && fromDir !== '..' && !fromDir.startsWith(`..${sep}`);
}

function posixRelative(from: string, to: string) {
	return relative(from, to).split(sep).join('/');
}

async function existingPath(path: string) {
	try {
		return await realpath(path);
	} catch (error) {
		if (!(error instanceof Error) || !('code' in error)) throw error;
		const { code } = error;
		if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error;
	}
}

function isBinary(source: Buffer) {
	// Git's binary check looks for a NUL in the first 8,000 bytes.
	return source.subarray(0, 8_000).includes(0);
}

async function readWorktree(
	repoRoot: string,
	worktreePath: string,
	ignoredIfPresent: boolean,
): Promise<Buffer | 'missing' | 'excluded'> {
	const path = await existingPath(worktreePath);
	if (!path) return 'missing';
	if (ignoredIfPresent || !isInside(repoRoot, path)) return 'excluded';
	if (!(await stat(path)).isFile()) return 'missing';
	const source = await readFile(path);
	return isBinary(source) ? 'excluded' : source;
}

function compareSource(
	sourcePath: string,
	patch: Exclude<FilePatch, { status: 'A' }>,
	before: string,
	current: Buffer | 'missing',
): SourceChange | undefined {
	if (current === 'missing') return { kind: 'deleted', sourcePath, before };
	const after = current.toString('utf8');
	// A staged deletion hides any untracked replacement from Git's patch.
	const gitRanges =
		patch.status === 'D'
			? parseRanges(createPatch('document', before, after, undefined, undefined, { context: 0 }))
			: patch.ranges;
	const toLineRange = (start: number, count: number): LineRange => {
		const first = count === 0 ? start : start - 1;
		return { start: first, end: first + count };
	};
	const ranges: ChangeRange[] = gitRanges.map(({ oldStart, oldCount, newStart, newCount }) => ({
		before: toLineRange(oldStart, oldCount),
		after: toLineRange(newStart, newCount),
	}));
	if (ranges.length) return { kind: 'modified', sourcePath, before, after, ranges };
}

async function readGitChanges(
	{ git, base }: Awaited<ReturnType<typeof openComparison>>,
	pathspec: string,
) {
	const patches = await runOperation(
		base.name,
		'read Git diff',
		async () => {
			const output = await git.raw([
				'--literal-pathspecs',
				'diff',
				'--raw',
				'-z',
				'--no-abbrev',
				'--diff-filter=ADM',
				'--no-renames',
				'--histogram',
				'--no-color',
				'--no-ext-diff',
				'--no-textconv',
				'--inter-hunk-context=0',
				'-U0',
				base.commitId,
				'--',
				pathspec,
			]);
			return parsePatches(output);
		},
		pathspec,
	);
	const listed = await runOperation(
		base.name,
		'list untracked sources',
		() =>
			git.raw([
				'--literal-pathspecs',
				'ls-files',
				'--others',
				'--exclude-standard',
				'-z',
				'--',
				pathspec,
			]),
		pathspec,
	);
	const untracked = new Set(listed.split('\0').filter(Boolean));
	return { patches, untracked };
}

export const collectChangedSources: ChangedSourceReader = async (
	project,
	baseBranch,
	{ docsDir, docsPattern } = {},
) => {
	const comparison = await openComparison(project.root, baseBranch);
	const { repoRoot, git } = comparison;
	const docsPath = resolveDocsPath(project, docsDir);
	const docsRoot = await runOperation(
		baseBranch,
		'locate docs sources',
		async () => (await existingPath(docsPath)) ?? docsPath,
		docsPath,
	);
	if (!isInside(repoRoot, docsRoot)) return [];
	const matchesDocs = createDocsMatcher(docsPattern);
	const projectRoot = fileURLToPath(project.root);
	const pathspec = posixRelative(repoRoot, docsRoot) || '.';
	const { patches, untracked } = await readGitChanges(comparison, pathspec);
	const changes: SourceChange[] = [];
	for (const repoPath of new Set([...patches.keys(), ...untracked])) {
		const worktreePath = join(repoRoot, repoPath);
		const docsRelative = posixRelative(docsRoot, worktreePath);
		if (!isInside(docsRoot, worktreePath) || !matchesDocs(docsRelative)) continue;
		const sourcePath = posixRelative(projectRoot, join(docsPath, docsRelative));
		const patch = patches.get(repoPath);
		const ignoredIfPresent = patch?.status === 'D' && !untracked.has(repoPath);
		const current = await runOperation(
			baseBranch,
			'read worktree source',
			() => readWorktree(repoRoot, worktreePath, ignoredIfPresent),
			repoPath,
		);
		if (current === 'excluded') continue;
		if (!patch || patch.status === 'A') {
			if (current !== 'missing') changes.push({ kind: 'added', sourcePath });
			continue;
		}
		const previous = await runOperation<Buffer>(
			baseBranch,
			'read baseline blob',
			() => git.binaryCatFile(['blob', patch.oldBlob]),
			repoPath,
		);
		if (isBinary(previous)) continue;
		const change = compareSource(sourcePath, patch, previous.toString('utf8'), current);
		if (change) changes.push(change);
	}
	return changes;
};
