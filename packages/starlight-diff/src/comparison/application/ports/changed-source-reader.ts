import type { SourceChange } from '../../domain/document-change';

export interface ComparisonProject {
	root: URL;
	srcDir: URL;
}

export interface SourceOptions {
	sourcePath?: string;
	docsDir?: string;
	docsPattern?: string | string[];
}

export type ChangedSourceReader = (
	project: ComparisonProject,
	baseBranch: string,
	options?: SourceOptions,
) => Promise<SourceChange[]>;
