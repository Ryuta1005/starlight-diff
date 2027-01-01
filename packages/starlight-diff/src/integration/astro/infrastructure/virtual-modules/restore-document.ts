import {
	type ChangeRange,
	ChangeType,
	Document,
	LineRange,
	type ModifiedSourceChange,
	type SourceChange,
} from '../../../../domain/document/api';

type SerializedLineRange = Pick<LineRange, 'start' | 'end'>;

type SerializedChangeRange = {
	readonly before: SerializedLineRange;
	readonly after: SerializedLineRange;
};

type SerializedModifiedSourceChange = Omit<ModifiedSourceChange, 'ranges'> & {
	readonly ranges: readonly [SerializedChangeRange, ...SerializedChangeRange[]];
};

type SerializedDocument = {
	readonly path: string;
	readonly sourceChanges:
		| readonly []
		| readonly [Exclude<SourceChange, ModifiedSourceChange> | SerializedModifiedSourceChange];
};

function restoreChangeRange({ before, after }: SerializedChangeRange): ChangeRange {
	const previous = LineRange.create(before.start, before.end);
	const current = LineRange.create(after.start, after.end);
	if (!previous || !current) throw new TypeError('Invalid serialized Document');
	return { before: previous, after: current };
}

export function restoreDocument({ path, sourceChanges }: SerializedDocument): Document {
	const [change] = sourceChanges;
	if (!change) return new Document(path, []);
	if (change.type !== ChangeType.Modified) return new Document(path, [change]);
	const [first, ...remaining] = change.ranges;
	return new Document(path, [
		{ ...change, ranges: [restoreChangeRange(first), ...remaining.map(restoreChangeRange)] },
	]);
}
