import {
	type ChangeRange,
	ChangeType,
	Document,
	type DocumentChange,
	LineRange,
	type ModifiedDocumentChange,
} from '../../../../domain/document/api';

type SerializedLineRange = Pick<LineRange, 'start' | 'end'>;

type SerializedChangeRange = {
	readonly before: SerializedLineRange;
	readonly after: SerializedLineRange;
};

type SerializedModifiedDocumentChange = Omit<ModifiedDocumentChange, 'ranges'> & {
	readonly ranges: readonly [SerializedChangeRange, ...SerializedChangeRange[]];
};

type SerializedDocument = {
	readonly path: string;
	readonly documentChanges:
		| readonly []
		| readonly [Exclude<DocumentChange, ModifiedDocumentChange> | SerializedModifiedDocumentChange];
};

function restoreChangeRange({ before, after }: SerializedChangeRange): ChangeRange {
	const previous = LineRange.create(before.start, before.end);
	const current = LineRange.create(after.start, after.end);
	if (!previous || !current) throw new TypeError('Invalid serialized Document');
	return { before: previous, after: current };
}

export function restoreDocument({ path, documentChanges }: SerializedDocument): Document {
	const [change] = documentChanges;
	if (!change) return new Document(path, []);
	if (change.type !== ChangeType.Modified) return new Document(path, [change]);
	const [first, ...remaining] = change.ranges;
	return new Document(path, [
		{ ...change, ranges: [restoreChangeRange(first), ...remaining.map(restoreChangeRange)] },
	]);
}
