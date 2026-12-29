export type SourceChange = { repoPath: string; sourcePath: string } & (
	| { before: string | undefined; after: string }
	| { before: string; after: undefined }
);

export function classifyDocument({ before, after }: SourceChange) {
	if (after === undefined) return { kind: 'deleted' as const, before };
	if (before === undefined) return { kind: 'added' as const, before, after };
	return { kind: 'modified' as const, before, after };
}
