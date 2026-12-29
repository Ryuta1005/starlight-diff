import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyDocument } from '../domain/document-change.js';
import { type BodyDiff, planBodyDiff } from '../domain/plan-body-diff.js';
import { resolveDocsPath } from './document-source-path.js';
import type {
	ChangedSourceReader,
	ComparisonProject,
	SourceOptions,
} from './ports/changed-source-reader.js';
import type { MarkdownReader } from './ports/markdown-reader.js';

export interface ComparisonOptions extends SourceOptions {
	filesOnly?: boolean;
	locales?: string[];
}

export interface DeletedDocument {
	id: string;
	locale?: string;
	path: string;
	route: string;
	title?: string;
	sourcePath: string;
	markdown: string;
}

export interface FileChanges {
	added: string[];
	modified: string[];
	deleted: DeletedDocument[];
}

function deletedDocument(
	sourcePath: string,
	before: string,
	path: string,
	locales: string[],
	metadata: { title?: string; slug?: string },
): DeletedDocument {
	const directory = path.split('/')[0];
	const defaultRoute = path.replace(/\.mdx?$/i, '').replace(/(^|\/)index$/, '');
	return {
		id: Buffer.from(sourcePath).toString('base64url'),
		locale: locales.includes(directory) ? directory : undefined,
		path,
		route: (metadata.slug ?? defaultRoute).normalize().replace(/(^|\/)index$/, ''),
		title: metadata.title,
		sourcePath,
		markdown: before,
	};
}

export async function prepareDiffs<Node>(
	readChangedSources: ChangedSourceReader,
	markdown: MarkdownReader<Node>,
	project: ComparisonProject,
	baseBranch: string,
	{ filesOnly, locales = [], ...selection }: ComparisonOptions = {},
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
				files.deleted.push(
					deletedDocument(sourcePath, before, path, locales, markdown.readMetadata(before)),
				);
				continue;
			}
			files[change.kind].push(sourcePath);
			if (filesOnly) continue;
			const diff = planBodyDiff(change.before, change.after, markdown.readBlocks);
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
