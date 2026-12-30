import type { ChangeRange } from './range';

export type SourceChange = { sourcePath: string } & (
	| { kind: 'added' }
	| { kind: 'modified'; before: string; after: string; ranges: ChangeRange[] }
	| { kind: 'deleted'; before: string }
);

export interface SourceOptions {
	docsDir?: string;
	docsPattern?: string[];
}
