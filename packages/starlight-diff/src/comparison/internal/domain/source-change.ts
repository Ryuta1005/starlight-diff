import { structuredPatch } from 'diff';
import type { ChangeRange } from './change-range';

export type ChangeKind = 'added' | 'modified' | 'deleted';

export interface SourceChangeBase {
	kind: ChangeKind;
	sourcePath: string;
}

export interface AddedSourceChange extends SourceChangeBase {
	kind: 'added';
}

export interface ModifiedSourceChange extends SourceChangeBase {
	kind: 'modified';
	before: string;
	after: string;
	ranges: ChangeRange[];
}

export interface DeletedSourceChange extends SourceChangeBase {
	kind: 'deleted';
	before: string;
}

export type SourceChange = AddedSourceChange | ModifiedSourceChange | DeletedSourceChange;

export function compareSourceRanges(before: string, after: string): ChangeRange[] {
	return structuredPatch('document', 'document', before, after, undefined, undefined, {
		context: 0,
	}).hunks.map(({ oldStart, oldLines, newStart, newLines }) => {
		const toLineRange = (start: number, count: number) => {
			const first = start - 1;
			return { start: first, end: first + count };
		};
		return {
			before: toLineRange(oldStart, oldLines),
			after: toLineRange(newStart, newLines),
		};
	});
}

export interface SourceOptions {
	docsDir?: string;
	docsPattern?: string[];
}

export interface ComparisonProject {
	root: URL;
	srcDir: URL;
}
