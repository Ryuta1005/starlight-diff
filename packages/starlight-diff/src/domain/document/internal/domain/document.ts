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

export interface AddedDocumentChange {
	readonly type: typeof ChangeType.Added;
}

export interface ModifiedDocumentChange {
	readonly type: typeof ChangeType.Modified;
	readonly before: string;
	readonly after: string;
	readonly ranges: readonly [ChangeRange, ...ChangeRange[]];
}

export interface DeletedDocumentChange {
	readonly type: typeof ChangeType.Deleted;
	readonly before: string;
}

export type DocumentChange = AddedDocumentChange | ModifiedDocumentChange | DeletedDocumentChange;

export interface DocumentChangeStatus {
	readonly path: string;
	readonly changeType: ChangeType;
}

type DocumentChanges = readonly [] | readonly [DocumentChange];

export class Document {
	public constructor(
		public readonly path: string,
		private readonly documentChanges: DocumentChanges,
	) {}

	public getDocumentChange(): DocumentChange | undefined {
		return this.documentChanges[0];
	}

	public getChangeType(): ChangeType | undefined {
		return this.getDocumentChange()?.type;
	}

	public toDocumentChangeStatus(): DocumentChangeStatus | undefined {
		const changeType = this.getChangeType();
		return changeType === undefined ? undefined : { path: this.path, changeType };
	}
}
