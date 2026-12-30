import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readMetadata } from '../../markup/read-frontmatter';
import { lineOffset } from '../../markup/source-position';
import type { ChangeRange } from '../domain/change-range';
import { resolveDocsPath } from './document-source-path';
import type {
	ChangedSourceReader,
	ComparisonProject,
	SourceOptions,
} from './ports/changed-source-reader';

export type BodyDiff =
	| 'new-page'
	| {
			before: string;
			ranges: ChangeRange[];
			lineOffset: number;
	  };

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

export async function prepareDiffs(
	readChangedSources: ChangedSourceReader,
	project: ComparisonProject,
	baseBranch: string,
	selection: SourceOptions = {},
) {
	if (typeof baseBranch !== 'string' || baseBranch.trim() === '') {
		const value = typeof baseBranch === 'string' ? JSON.stringify(baseBranch) : typeof baseBranch;
		throw new Error(`starlight-diff: baseBranch ${value} must be a non-empty local branch name`);
	}
	const sources = await readChangedSources(project, baseBranch, selection);
	const diffs = new Map<string, BodyDiff>();
	const files: FileChanges = { added: [], modified: [], deleted: [] };
	const docsDir = resolveDocsPath(project, selection.docsDir);
	const projectDir = fileURLToPath(project.root);
	for (const source of sources) {
		const { sourcePath } = source;
		if (source.kind === 'deleted') {
			const path = relative(docsDir, resolve(projectDir, sourcePath)).split(sep).join('/');
			files.deleted.push({
				path,
				sourcePath,
				markdown: source.before,
				...readMetadata(source.before),
			});
			continue;
		}
		files[source.kind].push(sourcePath);
		diffs.set(
			sourcePath,
			source.kind === 'added'
				? 'new-page'
				: {
						before: source.before,
						ranges: source.ranges,
						lineOffset: lineOffset(sourcePath, source.after),
					},
		);
	}
	return { diffs: Object.fromEntries(diffs), files };
}
