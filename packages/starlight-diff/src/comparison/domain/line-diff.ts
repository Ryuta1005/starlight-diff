import { diffLines } from 'diff';

export interface LineChange {
	oldStart: number;
	oldCount: number;
	newStart: number;
	newCount: number;
}

export function collectLineChanges(before: string, after: string): LineChange[] {
	const changes: LineChange[] = [];
	let oldLine = 1;
	let newLine = 1;
	let run: LineChange | undefined;
	for (const { added, removed, count } of diffLines(before, after)) {
		if (!added && !removed) {
			run = undefined;
			oldLine += count;
			newLine += count;
			continue;
		}
		if (!run) {
			run = { oldStart: oldLine, oldCount: 0, newStart: newLine, newCount: 0 };
			changes.push(run);
		}
		if (removed) {
			run.oldCount += count;
			oldLine += count;
		} else {
			run.newCount += count;
			newLine += count;
		}
	}
	return changes;
}
