import type { LineRange } from './line-range';

export interface ChangeRange {
	readonly before: LineRange;
	readonly after: LineRange;
}

export const ChangeType = {
	Added: 'added',
	Modified: 'modified',
	Deleted: 'deleted',
} as const;

export type ChangeType = (typeof ChangeType)[keyof typeof ChangeType];

export interface AddedSourceChange {
	readonly type: typeof ChangeType.Added;
}

export interface ModifiedSourceChange {
	readonly type: typeof ChangeType.Modified;
	readonly before: string;
	readonly after: string;
	readonly ranges: readonly [ChangeRange, ...ChangeRange[]];
}

export interface DeletedSourceChange {
	readonly type: typeof ChangeType.Deleted;
	readonly before: string;
}

export type SourceChange = AddedSourceChange | ModifiedSourceChange | DeletedSourceChange;

export interface DocumentChange {
	readonly path: string;
	readonly changeType: ChangeType;
}

type SourceChanges = readonly [] | readonly [SourceChange];

export class Document {
	public constructor(
		public readonly path: string,
		private readonly sourceChanges: SourceChanges,
	) {}

	public getSourceChange(): SourceChange | undefined {
		return this.sourceChanges[0];
	}

	public getChangeType(): ChangeType | undefined {
		return this.getSourceChange()?.type;
	}

	public toDocumentChange(): DocumentChange | undefined {
		const changeType = this.getChangeType();
		return changeType === undefined ? undefined : { path: this.path, changeType };
	}
}
