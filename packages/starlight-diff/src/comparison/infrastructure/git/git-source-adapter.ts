import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPatch } from 'diff';
import { resolveDocsPath } from '../../application/document-source-path';
import type { ChangedSourceReader } from '../../application/ports/changed-source-reader';
import type { SourceChange } from '../../domain/document-change';
import { createDocsMatcher } from './document-matcher';
import { parsePatches, parseRanges } from './parse-patch';
import { createSimpleGitClient } from './simple-git-client';

interface ComparisonBase {
	name: string;
	commitId: string;
}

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
		const base: ComparisonBase = { name: baseBranch, commitId };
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

export const collectChangedSources: ChangedSourceReader = async (
	project,
	baseBranch,
	{ docsDir, docsPattern } = {},
) => {
	const { repoRoot, git, base } = await openComparison(project.root, baseBranch);
	const docsPath = resolveDocsPath(project, docsDir);
	const docsRoot = await runOperation(
		base.name,
		'locate docs sources',
		async () => (await existingPath(docsPath)) ?? docsPath,
		docsPath,
	);
	if (!isInside(repoRoot, docsRoot)) return [];
	const matchesDocs = createDocsMatcher(docsPattern);
	const isDocsSource = (repoPath: string) => {
		const path = join(repoRoot, repoPath);
		return isInside(docsRoot, path) && matchesDocs(posixRelative(docsRoot, path));
	};
	const projectRoot = fileURLToPath(project.root);
	const pathspec = posixRelative(repoRoot, docsRoot) || '.';
	const patches = await runOperation(base.name, 'read Git diff', async () =>
		parsePatches(
			await git.raw([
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
			]),
		),
	);
	const listed = await runOperation(base.name, 'list untracked sources', () =>
		git.raw([
			'--literal-pathspecs',
			'ls-files',
			'--others',
			'--exclude-standard',
			'-z',
			'--',
			pathspec,
		]),
	);
	const untracked = new Set(listed.split('\0').filter(Boolean));
	const changes: SourceChange[] = [];
	for (const repoPath of new Set([...patches.keys(), ...untracked])) {
		if (!isDocsSource(repoPath)) continue;
		const patch = patches.get(repoPath);
		const worktreePath = join(repoRoot, repoPath);
		const sourcePath = posixRelative(projectRoot, join(docsPath, relative(docsRoot, worktreePath)));
		const current = await runOperation(
			base.name,
			'read worktree source',
			async () => {
				const path = await existingPath(worktreePath);
				if (!path) return;
				if (!isInside(repoRoot, path) || (patch?.status === 'D' && !untracked.has(repoPath)))
					return 'skip';
				if ((await stat(path)).isFile()) return readFile(path);
			},
			repoPath,
		);
		if (current === 'skip' || (current && isBinary(current))) continue;
		if (!patch || patch.status === 'A') {
			if (current) changes.push({ kind: 'added', repoPath, sourcePath });
			continue;
		}
		const previous = await runOperation<Buffer>(
			base.name,
			'read baseline blob',
			() => git.binaryCatFile(['blob', patch.oldBlob]),
			repoPath,
		);
		if (isBinary(previous)) continue;
		const before = previous.toString('utf8');
		if (!current) {
			changes.push({ kind: 'deleted', repoPath, sourcePath, before });
			continue;
		}
		const after = current.toString('utf8');
		// Git sees a staged deletion even if a new untracked file occupies the same path.
		const ranges =
			patch.status === 'D'
				? parseRanges(createPatch('document', before, after, undefined, undefined, { context: 0 }))
				: patch.ranges;
		if (ranges.length)
			changes.push({ kind: 'modified', repoPath, sourcePath, before, after, ranges });
	}
	return changes;
};
