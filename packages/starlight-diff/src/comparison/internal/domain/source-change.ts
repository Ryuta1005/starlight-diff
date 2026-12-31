import { structuredPatch } from 'diff';
import type { ChangeRange } from './change-range';

export type SourceChange = { sourcePath: string } & (
	| { kind: 'added' }
	| { kind: 'modified'; before: string; after: string; ranges: ChangeRange[] }
	| { kind: 'deleted'; before: string }
);

export type ChangeKind = SourceChange['kind'];

export function classifySourceChange({
	sourcePath,
	before,
	after,
	ranges,
}: {
	sourcePath: string;
	before: string | undefined;
	after: string | undefined;
	ranges: ChangeRange[] | undefined;
}): SourceChange | undefined {
	if (before === undefined) {
		if (after === undefined) return;
		return { kind: 'added', sourcePath };
	}
	if (after === undefined) return { kind: 'deleted', sourcePath, before };
	// undefined requests a text-based fallback; [] means the adapter found no change ranges.
	const changeRanges =
		ranges ??
		structuredPatch('document', 'document', before, after, undefined, undefined, {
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
	if (!changeRanges.length) return;
	return { kind: 'modified', sourcePath, before, after, ranges: changeRanges };
}

export interface SourceOptions {
	docsDir?: string;
	docsPattern?: string[];
}

export interface ComparisonProject {
	root: URL;
	srcDir: URL;
}
