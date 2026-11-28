import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import { simpleGit } from 'simple-git';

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
	run: () => Promise<T>,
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

interface SourceChange {
	repoPath: string;
	sourcePath: string;
	before: string | undefined;
	after: string;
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
		const { code } = error as NodeJS.ErrnoException;
		if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error;
	}
}

function isBinary(source: Buffer) {
	// Git's binary check looks for a NUL in the first 8,000 bytes.
	return source.subarray(0, 8_000).includes(0);
}

export async function collectChangedSources(
	config: Pick<AstroConfig, 'root' | 'srcDir'>,
	baseBranch: string,
	requestedSource?: string,
): Promise<SourceChange[]> {
	const { repoRoot, git, base } = await openComparison(config.root, baseBranch);
	const docsPath = join(fileURLToPath(config.srcDir), 'content', 'docs');
	const docsRoot = await runOperation(
		base.name,
		'locate docs sources',
		async () => {
			const path = await existingPath(docsPath);
			if (path && isInside(repoRoot, path) && (await stat(path)).isDirectory()) return path;
		},
		docsPath,
	);
	if (!docsRoot) return [];
	const projectRoot = fileURLToPath(config.root);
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
	const sources = new Set(
		listed.split('\0').filter((path) => ['.md', '.mdx'].includes(extname(path).toLowerCase())),
	);
	if (sources.size === 0) return [];

	const tree = await runOperation(base.name, 'list baseline blobs', () =>
		git.raw(['--literal-pathspecs', 'ls-tree', '-r', '-z', base.commitId, '--', pathspec]),
	);
	const baselineBlobs = new Map<string, string>();
	for (const entry of tree.split('\0')) {
		const blob = entry.match(/^100[0-7]{3} blob ([a-f0-9]+)\t([\s\S]*)$/);
		if (blob) baselineBlobs.set(blob[2], blob[1]);
	}

	const changes: SourceChange[] = [];
	for (const repoPath of sources) {
		const worktreePath = join(repoRoot, repoPath);
		if (requestedSource !== undefined && worktreePath !== target) continue;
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
					return readFile(physicalPath);
				}
			},
			repoPath,
		);
		if (!current) continue;
		const blobId = baselineBlobs.get(repoPath);
		const baseline = blobId
			? await runOperation<Buffer>(
					base.name,
					'read baseline blob',
					() => git.binaryCatFile(['blob', blobId]),
					repoPath,
				)
			: undefined;
		if (baseline ? current.equals(baseline) : current.length === 0) continue;
		if (isBinary(current) || (baseline && isBinary(baseline))) continue;
		const sourcePath = posixRelative(projectRoot, join(docsPath, relative(docsRoot, worktreePath)));
		changes.push({
			repoPath,
			sourcePath,
			before: baseline?.toString('utf8'),
			after: current.toString('utf8'),
		});
	}
	return changes;
}
