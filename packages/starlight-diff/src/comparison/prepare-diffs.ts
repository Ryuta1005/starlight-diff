import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineOffset } from '../markup/source-position';
import { resolveDocsPath } from './document-source-path';

// With count 0, start is the line immediately before the insertion or deletion.
export interface ChangeRange {
	oldStart: number;
	oldCount: number;
	newStart: number;
	newCount: number;
}

export type SourceChange = { sourcePath: string } & (
	| { kind: 'added' }
	| { kind: 'modified'; before: string; after: string; ranges: ChangeRange[] }
	| { kind: 'deleted'; before: string }
);

export interface ComparisonProject {
	root: URL;
	srcDir: URL;
}

export interface SourceOptions {
	docsDir?: string;
	docsPattern?: string[];
}

export type ChangedSourceReader = (
	project: ComparisonProject,
	baseBranch: string,
	options?: SourceOptions,
) => Promise<SourceChange[]>;

export type BodyDiff =
	| 'new-page'
	| {
			before: string;
			ranges: ChangeRange[];
			lineOffset: number;
	  };

export interface DeletedSource {
	path: string;
	sourcePath: string;
	markdown: string;
}

export interface FileChanges {
	diffs: Partial<Record<string, BodyDiff>>;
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
	const diffs: FileChanges['diffs'] = {};
	const deleted: DeletedSource[] = [];
	const docsDir = resolveDocsPath(project, selection.docsDir);
	const projectDir = fileURLToPath(project.root);
	for (const source of sources) {
		const { sourcePath } = source;
		switch (source.kind) {
			case 'added':
				diffs[sourcePath] = 'new-page';
				break;
			case 'modified':
				diffs[sourcePath] = {
					before: source.before,
					ranges: source.ranges,
					lineOffset: lineOffset(sourcePath, source.after),
				};
				break;
			case 'deleted': {
				const path = relative(docsDir, resolve(projectDir, sourcePath)).split(sep).join('/');
				deleted.push({ path, sourcePath, markdown: source.before });
			}
		}
	}
	return { diffs, deleted };
}
