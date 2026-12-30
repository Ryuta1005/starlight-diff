// With count 0, start is the line immediately before the insertion or deletion.
export interface ChangeRange {
	oldStart: number;
	oldCount: number;
	newStart: number;
	newCount: number;
}
