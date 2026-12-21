import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import picomatch from 'picomatch';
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

export interface SourceOptions {
	sourcePath?: string;
	filesOnly?: boolean;
	docsDir?: string;
	docsPattern?: string | string[];
}

function isInside(dir: string, path: string) {
	const fromDir = relative(dir, path);
	return !isAbsolute(fromDir) && fromDir !== '..' && !fromDir.startsWith(`..${sep}`);
}

function posixRelative(from: string, to: string) {
	return relative(from, to).split(sep).join('/');
}

export function resolveDocsPath(config: Pick<AstroConfig, 'root' | 'srcDir'>, docsDir?: string) {
	if (docsDir === undefined) return join(fileURLToPath(config.srcDir), 'content', 'docs');
	return resolve(fileURLToPath(config.root), docsDir);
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

function blobHashAlgorithm(blobId: string) {
	if (/^[a-f0-9]{40}$/.test(blobId)) return 'sha1';
	if (/^[a-f0-9]{64}$/.test(blobId)) return 'sha256';
}

function gitBlobId(source: Buffer, algorithm: 'sha1' | 'sha256') {
	return createHash(algorithm).update(`blob ${source.length}\0`).update(source).digest('hex');
}

function isMarkdown(path: string) {
	const extension = extname(path).toLowerCase();
	return extension === '.md' || extension === '.mdx';
}

export function createDocsMatcher(pattern?: string | string[]) {
	if (pattern === undefined) return isMarkdown;
	const patterns = (Array.isArray(pattern) ? pattern : [pattern]).filter(Boolean);
	const isNegation = (value: string) => value.startsWith('!') && !value.startsWith('!(');
	const positive = patterns.filter((value) => !isNegation(value));
	const ignored = patterns
		.filter(isNegation)
		.flatMap((value) => [value.slice(1), `${value.slice(1)}/**`]);
	const matches = picomatch(positive, { ignore: ignored });
	return (path: string) => isMarkdown(path) && matches(path);
}

export async function collectChangedSources(
	config: Pick<AstroConfig, 'root' | 'srcDir'>,
	baseBranch: string,
	{ sourcePath: requestedSource, docsDir, docsPattern }: SourceOptions = {},
): Promise<SourceChange[]> {
	const { repoRoot, git, base } = await openComparison(config.root, baseBranch);
	const docsPath = resolveDocsPath(config, docsDir);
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
	const sources = new Set(listed.split('\0').filter(isDocsSource));
	const tree = await runOperation(base.name, 'list baseline blobs', () =>
		git.raw(['--literal-pathspecs', 'ls-tree', '-r', '-z', base.commitId, '--', pathspec]),
	);
	const baselineBlobs = new Map<string, string>();
	for (const entry of tree.split('\0')) {
		const blob = entry.match(/^100[0-7]{3} blob ([^\t]+)\t([\s\S]*)$/);
		if (blob && isDocsSource(blob[2])) baselineBlobs.set(blob[2], blob[1]);
	}
	const replacementRefs = await runOperation(base.name, 'list replacement refs', () =>
		git.raw(['replace', '--list']),
	);
	const canCompareBlobIds = replacementRefs.trim().length === 0;

	const changes: SourceChange[] = [];
	for (const repoPath of new Set([...sources, ...baselineBlobs.keys()])) {
		const worktreePath = join(repoRoot, repoPath);
		if (requestedSource !== undefined && worktreePath !== target) continue;
		const blobId = baselineBlobs.get(repoPath);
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
