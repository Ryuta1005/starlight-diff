import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyDocument } from '../domain/document-change';
import type { BodyDiff } from '../domain/plan-body-diff';
import { resolveDocsPath } from './document-source-path';
import type {
	ChangedSourceReader,
	ComparisonProject,
	SourceOptions,
} from './ports/changed-source-reader';
import type { MarkdownReader } from './ports/markdown-reader';
import { prepareBodyDiff } from './prepare-body-diff';

export interface ComparisonOptions extends SourceOptions {
	filesOnly?: boolean;
}

export interface DeletedSource {
	path: string;
	title?: string;
	slug?: string;
	sourcePath: string;
	markdown: string;
}

export interface FileChanges {
	added: string[];
	modified: string[];
	deleted: DeletedSource[];
}

export async function prepareDiffs<Node>(
	readChangedSources: ChangedSourceReader,
	markdown: MarkdownReader<Node>,
	project: ComparisonProject,
	baseBranch: string,
	{ filesOnly, ...selection }: ComparisonOptions = {},
) {
	if (typeof baseBranch !== 'string' || baseBranch.trim() === '') {
		const value = typeof baseBranch === 'string' ? JSON.stringify(baseBranch) : typeof baseBranch;
		throw new Error(`starlight-diff: baseBranch ${value} must be a non-empty local branch name`);
	}
	const sources = await readChangedSources(project, baseBranch, selection);
	const diffs = new Map<string, BodyDiff<Node>>();
	const files: FileChanges = { added: [], modified: [], deleted: [] };
	const docsDir = resolveDocsPath(project, selection.docsDir);
	const projectDir = fileURLToPath(project.root);
	for (const source of sources) {
		const { repoPath, sourcePath } = source;
		const change = classifyDocument(source);
		try {
			if (change.kind === 'deleted') {
				const { before } = change;
				const path = relative(docsDir, resolve(projectDir, sourcePath)).split(sep).join('/');
				files.deleted.push({
					path,
					sourcePath,
					markdown: before,
					...markdown.readMetadata(before),
				});
				continue;
			}
			files[change.kind].push(sourcePath);
			if (filesOnly) continue;
			const diff = prepareBodyDiff(change.before, change.after, markdown.readBlocks);
			if (diff) diffs.set(sourcePath, diff);
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : String(cause);
			throw new Error(
				`starlight-diff (${JSON.stringify(baseBranch)}): prepare body diff ${JSON.stringify(repoPath)}: ${detail}`,
				{ cause },
			);
		}
	}
	return { diffs: Object.fromEntries(diffs), files };
}
