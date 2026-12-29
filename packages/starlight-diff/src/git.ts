import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { simpleGit } from 'simple-git';
import { type SourceSelection, selectSourcePaths } from './source-selection.js';

interface ComparisonBase {
	name: string;
	commitId: string;
}

export function createGit(baseDir: string) {
	return simpleGit({
		baseDir,
		trimmed: false,
		errors(error, { exitCode, stdErr }) {
			if (error instanceof Error) return error;
			if (exitCode === 0) return;
			const diagnostic = Buffer.concat(stdErr).toString('utf8').trimEnd();
			return new Error(diagnostic || `Git exited with exit code ${exitCode}`);
		},
	});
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
		const path = await createGit(fileURLToPath(root)).raw(['rev-parse', '--show-toplevel']);
		return path.replace(/\n$/, '');
	});
	return runOperation(baseBranch, 'resolve local branch', async () => {
		const git = createGit(repoRoot);
		const objectId = (
			await git.raw(['show-ref', '--verify', '--hash', '--', `refs/heads/${baseBranch}`])
		).trim();
		const commitId = (await git.raw(['rev-parse', '--verify', `${objectId}^{commit}`])).trim();
		const base: ComparisonBase = { name: baseBranch, commitId };
		return { repoRoot, git, base };
	});
}

interface SourceLocation {
	repoPath: string;
	sourcePath: string;
}

type SourceChange = SourceLocation &
	({ before: string | undefined; after: string } | { before: string; after: undefined });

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
		const { code } = error as NodeJS.ErrnoException;
		if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error;
	}
}

async function worktreeCandidates(repoRoot: string, baseBranch: string, listed: string) {
	const candidates = new Set(listed.split('\0').filter(Boolean));
	const descendantsByConflict = new Map<string, string[]>();
	for (const path of candidates) {
		for (let slash = path.lastIndexOf('/'); slash > 0; slash = path.lastIndexOf('/', slash - 1)) {
			const parent = path.slice(0, slash);
			if (!candidates.has(parent)) continue;
			const descendants = descendantsByConflict.get(parent);
			if (descendants) descendants.push(path);
			else descendantsByConflict.set(parent, [path]);
			break;
		}
	}

	// The index can retain paths that conflict with the shape of the worktree.
	for (const [path, descendants] of descendantsByConflict) {
		const entry = await runOperation(
			baseBranch,
			'inspect conflicting worktree path',
			async () => {
				try {
					return await stat(join(repoRoot, path));
				} catch (error) {
					const { code } = error as NodeJS.ErrnoException;
					// Keep the link as a leaf so only selected paths report resolution errors.
					if (code === 'ELOOP') return 'unresolved symlink' as const;
					if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error;
				}
			},
			path,
		);
		if (entry !== 'unresolved symlink' && !entry?.isFile()) candidates.delete(path);
		if (entry === 'unresolved symlink' || !entry?.isDirectory()) {
			for (const descendant of descendants) candidates.delete(descendant);
		}
	}
	return candidates;
}

function isBinary(source: Buffer) {
	// Git's binary check looks for a NUL in the first 8,000 bytes.
	return source.subarray(0, 8_000).includes(0);
}

function blobHashAlgorithm(blobId: string) {
	if (/^[a-f0-9]{40}$/.test(blobId)) return 'sha1';
	if (/^[a-f0-9]{64}$/.test(blobId)) return 'sha256';
}

function gitBlobId(source: Buffer, algorithm: 'sha1' | 'sha256') {
	return createHash(algorithm).update(`blob ${source.length}\0`).update(source).digest('hex');
}

export async function collectChangedSources(
	root: URL,
	baseBranch: string,
	{ directory: docsPath, pattern }: SourceSelection,
	requestedSource?: string,
): Promise<SourceChange[]> {
	const { repoRoot, git, base } = await openComparison(root, baseBranch);
	const docsRoot = await runOperation(
		base.name,
		'locate docs sources',
		async () => (await existingPath(docsPath)) ?? docsPath,
		docsPath,
	);
	if (!isInside(repoRoot, docsRoot)) return [];
	const projectRoot = fileURLToPath(root);
	const select = (repoPaths: Iterable<string>) => {
		const candidates = new Map<string, string>();
		for (const repoPath of repoPaths) {
			const path = join(repoRoot, repoPath);
			if (path !== docsRoot && isInside(docsRoot, path))
				candidates.set(posixRelative(docsRoot, path), repoPath);
		}
		const selected = new Set(selectSourcePaths(docsRoot, pattern, candidates.keys()));
		return [...candidates].filter(([path]) => selected.has(path)).map(([, repoPath]) => repoPath);
	};
	let target = docsRoot;
	if (requestedSource !== undefined) {
		const logicalPath = resolve(projectRoot, requestedSource);
		if (!isInside(docsPath, logicalPath)) return [];
		target = join(docsRoot, relative(docsPath, logicalPath));
	}
	const pathspec = posixRelative(repoRoot, target) || '.';
	const listed = await runOperation(base.name, 'list worktree sources', () =>
		git.raw([
			'--literal-pathspecs',
			'ls-files',
			'--cached',
			'--others',
			'--exclude-standard',
			'-z',
			'--',
			pathspec,
		]),
	);
	const sources = new Set(select(await worktreeCandidates(repoRoot, base.name, listed)));
	const tree = await runOperation(base.name, 'list baseline blobs', () =>
		git.raw(['--literal-pathspecs', 'ls-tree', '-r', '-z', base.commitId, '--', pathspec]),
	);
	const baselineBlobs = new Map<string, string>();
	for (const entry of tree.split('\0')) {
		const blob = entry.match(/^100[0-7]{3} blob ([^\t]+)\t([\s\S]*)$/);
		if (blob) baselineBlobs.set(blob[2], blob[1]);
	}
	const baselinePaths = new Set(select(baselineBlobs.keys()));
	const replacementRefs = await runOperation(base.name, 'list replacement refs', () =>
		git.raw(['replace', '--list']),
	);
	const canCompareBlobIds = replacementRefs.trim().length === 0;

	const changes: SourceChange[] = [];
	for (const repoPath of new Set([...sources, ...baselinePaths])) {
		const worktreePath = join(repoRoot, repoPath);
		if (requestedSource !== undefined && worktreePath !== target) continue;
		const blobId = baselinePaths.has(repoPath) ? baselineBlobs.get(repoPath) : undefined;
		const current = await runOperation(
			base.name,
			'read worktree source',
			async () => {
				const physicalPath = await existingPath(worktreePath);
				if (
					physicalPath &&
					isInside(repoRoot, physicalPath) &&
					(await stat(physicalPath)).isFile()
				) {
					if (!sources.has(repoPath)) return 'skip';
					return readFile(physicalPath);
				}
			},
			repoPath,
		);
		if (current === 'skip' || (!current && (!blobId || requestedSource !== undefined))) continue;
		const algorithm = blobId ? blobHashAlgorithm(blobId) : undefined;
		if (current && blobId && canCompareBlobIds && algorithm) {
			const currentBlobId = await runOperation(
				base.name,
				'calculate worktree blob ID',
				() => gitBlobId(current, algorithm),
				repoPath,
			);
			if (currentBlobId === blobId) continue;
		}
		const baseline = blobId
			? await runOperation<Buffer>(
					base.name,
					'read baseline blob',
					() => git.binaryCatFile(['blob', blobId]),
					repoPath,
				)
			: undefined;
		if ((current && isBinary(current)) || (baseline && isBinary(baseline))) continue;
		const sourcePath = posixRelative(projectRoot, join(docsPath, relative(docsRoot, worktreePath)));
		if (!current) {
			if (baseline)
				changes.push({ repoPath, sourcePath, before: baseline.toString('utf8'), after: undefined });
		} else if (baseline ? !current.equals(baseline) : true) {
			changes.push({
				repoPath,
				sourcePath,
				before: baseline?.toString('utf8'),
				after: current.toString('utf8'),
			});
		}
	}
	return changes;
}
