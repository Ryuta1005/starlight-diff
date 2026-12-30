import type { ChangeRange } from './change-range';

export type SourceChange = { repoPath: string; sourcePath: string } & (
	| { kind: 'added' }
	| { kind: 'modified'; before: string; after: string; ranges: ChangeRange[] }
	| { kind: 'deleted'; before: string }
);
