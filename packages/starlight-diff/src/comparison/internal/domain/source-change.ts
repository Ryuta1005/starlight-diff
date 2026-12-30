import type { ChangeRange } from './change-range';

export type SourceChange = { sourcePath: string } & (
	| { kind: 'added' }
	| { kind: 'modified'; before: string; after: string; ranges: ChangeRange[] }
	| { kind: 'deleted'; before: string }
);

export type ChangeKind = SourceChange['kind'];

export interface SourceOptions {
	docsDir?: string;
	docsPattern?: string[];
}

export interface ComparisonProject {
	root: URL;
	srcDir: URL;
}
