export type ChangeType = 'added' | 'modified' | 'deleted';

export interface LineRange {
	start: number;
	end: number;
}

export interface ChangeRange {
	before: LineRange;
	after: LineRange;
}

export type SourceChange =
	| { type: 'added' }
	| {
			type: 'modified';
			before: string;
			after: string;
			ranges: readonly [ChangeRange, ...ChangeRange[]];
	  }
	| { type: 'deleted'; before: string };

export interface Document {
	path: string;
	sourceChanges: readonly [] | readonly [SourceChange];
	getChangeType(): ChangeType | undefined;
}

export interface DocumentChange {
	path: string;
	changeType: ChangeType;
}

export function createDocument(
	path: string,
	sourceChanges: readonly [] | readonly [SourceChange],
): Document {
	return {
		path,
		sourceChanges,
		getChangeType() {
			return this.sourceChanges[0]?.type;
		},
	};
}
